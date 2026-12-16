import { makeDb, as } from "./harness.mjs";
import { U, seed } from "./seed.mjs";
const root = new URL("../../supabase/", import.meta.url).pathname;
const here = (f) => new URL(f, import.meta.url).pathname;
const mode = process.argv[2];
// "fresh": schema.sql alone. "upgrade": the live schema plus the earlier draft (follow requests,
// private profiles), with requests waiting, then this migration. Default: live schema plus the migration.
const files = mode === "fresh" ? [root + "schema.sql"] : [here("prod-schema.sql"), ...(mode === "upgrade" ? [here("social-draft.sql")] : []), root + "migrations/20261215_social.sql"];
const db = await makeDb(mode === "upgrade" ? files.slice(0, 2) : files);
await seed(db);
if (mode === "upgrade") {
  const { carol: c, dave: d, bob: b, alice: a } = U;
  await as(db, c, "select follow_user($1)", [b]);
  await as(db, d, "select follow_user($1)", [b]);
  await as(db, b, "select respond_follow_request($1, true)", [d]);
  await as(db, c, "select follow_user($1)", [a]);
  const before = await as(db, "admin", "select follower_id, status from follows order by 1, 2");
  if (before.filter((r) => r.status === "pending").length !== 1) throw new Error("upgrade setup: expected one waiting request");
  await db.applyFile(files[2]);
  await db.applyFile(files[2]); // twice: safe to re-run
  const after = await as(db, "admin", "select count(*)::int n from follows");
  const cols = await as(db, "admin", "select column_name from information_schema.columns where table_name = 'follows' order by 1");
  const priv = await as(db, "admin", "select count(*)::int n from profiles where not is_public");
  const ok1 = after[0].n === 3 && cols.map((r) => r.column_name).join() === "created_at,follower_id,following_id" && priv[0].n === 0;
  console.log(ok1 ? "PASS" : "FAIL", "upgrade: waiting request became a follow, request columns gone, every profile public");
  await as(db, "admin", "delete from follows");
  await as(db, "admin", "update profiles set is_public = false where id = $1", [U.bob]); // the old flag, to show it's ignored
  if (!ok1) process.exitCode = 1;
}
let fails = 0;
const ok = (c, m) => { console.log(c ? "PASS" : "FAIL", m); if (!c) fails++; };
const throws = async (p, re, m) => { try { await p; ok(false, m + " (no error)"); } catch (e) { ok(re.test(e.message), `${m} → "${e.message}"`); } };
const { alice, bob, carol, dave, eve } = U;
const rows = (uid, sql, p) => as(db, uid, sql, p);
const one = async (uid, sql, p) => (await rows(uid, sql, p))[0];
const sees = async (uid, table, owner) => (await rows(uid, `select 1 from ${table} where ${table === "profiles" ? "id" : "user_id"} = $1`, [owner])).length > 0;
const seesReview = async (uid, who) => (await rows(uid, "select 1 from reviews where id = $1", [`r-${who}`])).length > 0;

console.log("-- every profile is public");
ok(await sees(null, "profiles", alice) && await sees(null, "attendances", alice), "visitor sees a profile and its shows");
ok(await sees(null, "profiles", bob) && await sees(null, "attendances", bob) && await seesReview(null, "bob"), "an old is_public = false flag hides nothing");
let s = await one(null, "select * from profile_summary('bob')");
ok(s && s.can_view === true && s.bio === "bio of bob", "summary: bio and can_view for everyone");
ok((await rows(carol, "select 1 from lists where user_id = $1", [alice])).length === 1, "private list hidden, public list shown");
ok((await rows(alice, "select 1 from lists where user_id = $1", [alice])).length === 2, "owner sees their private list");

console.log("-- following is direct");
ok(await one(carol, "select follow_user($1) s", [alice]).then((r) => r.s) === "following", "follow → following at once");
ok(await one(carol, "select follow_user($1) s", [bob]).then((r) => r.s) === "following", "follow (old private flag) → following at once, no request");
ok(await one(carol, "select follow_user($1) s", [bob]).then((r) => r.s) === "following", "following twice is harmless");
ok((await one(carol, "select relation from profile_summary('bob')")).relation === "following", "summary shows Following");
ok((await one(bob, "select follows_you, followers from profile_summary('carol')")).follows_you === true, "Follows you on the other side");
ok((await one(null, "select followers from profile_summary('bob')")).followers === 1, "follower count");
await throws(rows(carol, "select follow_user($1)", [carol]), /yourself/, "can't follow yourself");
await throws(rows(carol, "select follow_user($1)", [eve]), /doesn.t exist/, "can't follow an unfinished account");
await throws(rows(null, "select follow_user($1)", [alice]), /permission denied|Sign in/, "visitors can't follow");
await throws(rows(bob, "select follow_requests()"), /does not exist/, "no follow requests function");
await throws(rows(bob, "select respond_follow_request($1, true)", [carol]), /does not exist/, "no approval function");
ok(Object.keys(await one(bob, "select * from social_counts()")).join() === "companion_requests", "badge counts only tags");
await as(db, carol, "select unfollow_user($1)", [bob]);
ok((await one(carol, "select relation, followers from profile_summary('bob')")).relation === "none", "unfollow");

console.log("-- direct writes are refused");
await throws(rows(dave, "insert into follows (follower_id, following_id) values ($1, $2)", [dave, bob]), /permission denied/, "can't insert a follow directly");
await throws(rows(carol, "delete from follows"), /permission denied/, "can't delete follows directly");
await throws(rows(carol, "insert into companion_tags (attendance_id, tagger_id, tagged_id, status) values ('a-alice', $1, $2, 'accepted')", [alice, carol]), /permission denied/, "can't forge a tag");
await as(db, carol, "select follow_user($1)", [bob]);
ok((await rows(dave, "select * from follows")).length === 0, "can't read other people's follow rows");
await throws(rows(dave, "select is_blocked_between($1, $2)", [alice, bob]), /permission denied/, "block lookup helper isn't callable");

console.log("-- follower lists");
await as(db, dave, "select follow_user($1)", [alice]);
let l = await rows(null, "select username from list_follows($1, 'followers')", [alice]);
ok(l.map((r) => r.username).sort().join() === "carol,dave", "followers list for visitors");
ok((await rows(carol, "select username, relation, follows_you from list_follows($1, 'followers', 'da')", [alice]))[0]?.username === "dave", "followers list filters by username");
ok((await rows(dave, "select username from list_follows($1, 'followers')", [bob])).map((r) => r.username).join() === "carol", "anyone sees anyone's lists");
ok((await rows(carol, "select username from list_follows($1, 'following')", [carol])).map((r) => r.username).sort().join() === "alice,bob", "following list");
await as(db, alice, "select remove_follower($1)", [dave]);
ok((await rows(null, "select username from list_follows($1, 'followers')", [alice])).length === 1, "remove follower");

console.log("-- search");
const search = async (uid, q) => (await rows(uid, "select username from search_users($1)", [q])).map((r) => r.username);
ok((await search(carol, "@CAR")).join() === "carol", "case and @ ignored");
ok(JSON.stringify(await search(carol, "a")) === JSON.stringify(["a_b", "alice", "axb", "carol", "dave"].sort((x, y) => (x.startsWith("a") === y.startsWith("a") ? x.localeCompare(y) : x.startsWith("a") ? -1 : 1))), "partial match, prefix first: " + (await search(carol, "a")).join());
ok((await search(carol, "a_")).join() === "a_b", "underscore is literal, not a wildcard");
ok(!(await search(carol, "eve")).length, "unfinished accounts excluded");
ok(!(await search(carol, "bio")).length && !(await search(carol, "Person")).length, "never matches bio or display name");
await throws(rows(null, "select * from search_users('a')"), /permission denied|Sign in/, "visitors can't search");

console.log("-- blocking");
await as(db, alice, "select block_user($1)", [carol]);
ok(!(await sees(carol, "attendances", alice)) && !(await sees(carol, "profiles", alice)), "blocked user can't read the profile while signed in");
await throws(rows(carol, "select * from list_follows($1, 'followers')", [alice]), /can.t see/, "…or its follower lists");
ok(!(await one(carol, "select * from profile_summary('alice')")), "blocker looks missing to the blocked user");
ok((await one(alice, "select * from profile_summary('carol')")).blocked === true, "blocker sees Blocked state");
ok(!(await search(carol, "alice")).length && !(await search(alice, "carol")).length, "blocked pairs hidden from each other's search");
ok((await rows(alice, "select 1 from follows where (follower_id = $1 and following_id = $2) or (follower_id = $2 and following_id = $1)", [carol, alice])).length === 0, "block removed the follow");
await throws(rows(carol, "select follow_user($1)", [alice]), /can.t follow/, "blocked user can't follow");
ok((await rows(alice, "select username from blocked_users()")).map((r) => r.username).join() === "carol", "blocked list");
await as(db, alice, "select unblock_user($1)", [carol]);
ok(await sees(carol, "attendances", alice), "unblock restores access");

console.log("-- companion tags");
ok((await one(alice, "select tag_companions('a-alice', $1) n", [[bob, carol, alice, eve]])).n === 2, "tag two people (self and unfinished account skipped)");
ok((await one(alice, "select tag_companions('a-alice', $1) n", [[bob, carol]])).n === 0, "no duplicate tags");
await throws(rows(carol, "select tag_companions('a-alice', $1)", [[dave]]), /own entries/, "can't tag on someone else's entry");
ok((await rows(dave, "select * from attendance_companions(array['a-alice'])")).length === 0, "others don't see pending tags");
ok((await rows(alice, "select status from attendance_companions(array['a-alice'])")).length === 2, "owner sees pending tags");
ok((await rows(alice, "select 1 from attendances where user_id = $1 or user_id = $2", [bob, carol])).length >= 0 && (await rows("admin", "select count(*)::int n from attendances where user_id = $1", [carol]))[0].n === 1, "tagging created no entry for the tagged person");
const req = await rows(carol, "select * from companion_requests()");
ok(req.length === 1 && req[0].show_name === "alice's show" && req[0].city === "Lisbon" && req[0].tagger_username === "alice", "carol sees the tag request with show, date and city");
ok((await one(carol, "select * from social_counts()")).companion_requests === 1, "tag count badge = 1");
await throws(rows(dave, "select respond_companion_tag($1, true)", [req[0].tag_id]), /no longer pending/, "only the tagged person can answer");
await as(db, carol, "select respond_companion_tag($1, true)", [req[0].tag_id]);
ok((await rows(dave, "select username from attendance_companions(array['a-alice'])")).map((r) => r.username).join() === "carol", "accepted tag visible to everyone who can see the entry");
ok((await rows(null, "select username from attendance_companions(array['a-alice'])")).map((r) => r.username).join() === "carol", "…including visitors");
const bobTag = (await rows(bob, "select tag_id from companion_requests()"))[0].tag_id;
await as(db, bob, "select respond_companion_tag($1, false)", [bobTag]);
ok((await rows(alice, "select username from attendance_companions(array['a-alice'])")).map((r) => r.username).join() === "carol", "declined tag disappears");
ok((await one(alice, "select tag_companions('a-alice', $1) n", [[bob]])).n === 0, "declined person can't be re-tagged on that entry");
await as(db, carol, "select leave_companion_tag($1)", [req[0].tag_id]);
ok((await rows(dave, "select * from attendance_companions(array['a-alice'])")).length === 0, "tagged person removed themselves");

console.log("-- blocks and tags");
await as(db, bob, "select tag_companions('a-bob', $1)", [[alice]]);
await as(db, alice, "select respond_companion_tag((select tag_id from companion_requests() limit 1), true)");
ok((await rows(dave, "select username from attendance_companions(array['a-bob'])")).map((r) => r.username).join() === "alice", "accepted tag visible to others");
await as(db, dave, "select block_user($1)", [alice]);
ok((await rows(dave, "select * from attendance_companions(array['a-bob'])")).length === 0, "blocked person's tag hidden from the blocker");
await as(db, dave, "select unblock_user($1)", [alice]);
await as(db, bob, "select block_user($1)", [alice]);
ok((await rows(bob, "select * from attendance_companions(array['a-bob'])")).length === 0, "blocking removes tags between the two");
await throws(rows(bob, "select tag_companions('a-bob', $1)", [[alice]]).then(async () => { if ((await rows(bob, "select * from companion_tags")).length) throw new Error("tagged"); throw new Error("skipped"); }), /skipped/, "can't tag someone you blocked");

console.log("-- existing diary writes still work");
await as(db, carol, "insert into attendances (id, user_id, event_id, status) values ('a-carol-2', $1, 'e-alice', 'attended')", [carol]);
await throws(rows(carol, "insert into attendances (id, user_id, event_id, status) values ('a-x', $1, 'e-alice', 'attended')", [dave]), /row-level security/, "can't write someone else's attendance");
await as(db, carol, "update profiles set bio = 'new' where id = $1", [carol]);
ok((await one(carol, "select bio from profiles where id = $1", [carol])).bio === "new", "profile update by owner");

console.log(fails ? `${fails} FAILED` : "ALL PASSED");

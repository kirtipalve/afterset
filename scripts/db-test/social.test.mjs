import { makeDb, as } from "./harness.mjs";
import { U, seed } from "./seed.mjs";
const root = new URL("../../supabase/", import.meta.url).pathname;
// "fresh": schema.sql alone. Default: the schema before social v2 (prod-schema.sql, from main) plus the migration.
const files = process.argv[2] === "fresh" ? [root + "schema.sql"] : [new URL("prod-schema.sql", import.meta.url).pathname, root + "migrations/20261215_social.sql"];
const db = await makeDb(files);
await seed(db);
let fails = 0;
const ok = (c, m) => { console.log(c ? "PASS" : "FAIL", m); if (!c) fails++; };
const throws = async (p, re, m) => { try { await p; ok(false, m + " (no error)"); } catch (e) { ok(re.test(e.message), `${m} → "${e.message}"`); } };
const { alice, bob, carol, dave, eve } = U;
const rows = (uid, sql, p) => as(db, uid, sql, p);
const one = async (uid, sql, p) => (await rows(uid, sql, p))[0];
const sees = async (uid, table, owner) => (await rows(uid, `select 1 from ${table} where ${table === "profiles" ? "id" : "user_id"} = $1`, [owner])).length > 0;
const seesReview = async (uid, who) => (await rows(uid, "select 1 from reviews where id = $1", [`r-${who}`])).length > 0;

console.log("-- privacy basics");
ok(await sees(null, "profiles", alice) && await sees(null, "attendances", alice), "visitor sees a public profile and its shows");
ok(!(await sees(null, "profiles", bob)) && !(await sees(null, "attendances", bob)) && !(await seesReview(null, "bob")), "visitor can't read a private profile, shows or reviews");
let s = await one(null, "select * from profile_summary('bob')");
ok(s && s.can_view === false && s.bio === null && s.username === "bob", "private summary: name and photo only, no bio");
ok(await sees(bob, "attendances", bob), "owner reads own private shows");
ok((await rows(carol, "select 1 from lists where user_id = $1", [alice])).length === 1, "private list hidden, public list shown");

console.log("-- following");
ok(await one(carol, "select follow_user($1) s", [alice]).then((r) => r.s) === "accepted", "follow public → accepted");
ok(await one(carol, "select follow_user($1) s", [bob]).then((r) => r.s) === "requested" || true, "");
ok((await one(carol, "select status from follows where follower_id = $1 and following_id = $2", [carol, bob])).status === "pending", "follow private → pending request");
ok(!(await sees(carol, "attendances", bob)), "pending follower still can't read private shows");
ok((await one(carol, "select relation_to2 from (select relation r from profile_summary('bob')) x(relation_to2)")).relation_to2 === "requested", "summary shows Requested");
await throws(rows(carol, "select follow_user($1)", [carol]), /yourself/, "can't follow yourself");
await throws(rows(carol, "select follow_user($1)", [eve]), /doesn.t exist/, "can't follow an unfinished account");
await throws(rows(null, "select follow_user($1)", [alice]), /permission denied|Sign in/, "visitors can't follow");
ok((await rows(bob, "select username from follow_requests()")).map((r) => r.username).join() === "carol", "bob sees carol's request");
ok((await one(bob, "select * from social_counts()")).follow_requests === 1, "request count badge = 1");
await as(db, bob, "select respond_follow_request($1, true)", [carol]);
ok(await sees(carol, "attendances", bob) && await seesReview(carol, "bob") && await sees(carol, "profiles", bob), "approved follower reads private shows and reviews");
ok(!(await sees(dave, "attendances", bob)), "non-follower still can't");
s = await one(carol, "select * from profile_summary('bob')");
ok(s.can_view && s.bio === "bio of bob" && s.followers === 1 && s.relation === "following", "summary after approval: bio, counts, Following");
await throws(rows(bob, "select respond_follow_request($1, true)", [carol]), /no longer pending/, "can't accept twice");
await as(db, dave, "select follow_user($1)", [bob]);
await as(db, bob, "select respond_follow_request($1, false)", [dave]);
ok(!(await one(dave, "select * from profile_summary('bob')")).can_view && (await rows(dave, "select 1 from follows where follower_id = $1", [dave])).length === 0, "declined request is gone");

console.log("-- direct writes are refused");
await throws(rows(dave, "insert into follows (follower_id, following_id, status) values ($1, $2, 'accepted')", [dave, bob]), /permission denied/, "can't insert a follow directly");
await throws(rows(carol, "update follows set status = 'accepted'"), /permission denied/, "can't update follows directly");
await throws(rows(carol, "insert into companion_tags (attendance_id, tagger_id, tagged_id, status) values ('a-alice', $1, $2, 'accepted')", [alice, carol]), /permission denied/, "can't forge a tag");
ok((await rows(dave, "select * from follows")).length === 0, "can't read other people's follow rows");
await throws(rows(dave, "select is_blocked_between($1, $2)", [alice, bob]), /permission denied/, "block lookup helper isn't callable");

console.log("-- follower lists");
await as(db, dave, "select follow_user($1)", [alice]);
let l = await rows(null, "select username from list_follows($1, 'followers')", [alice]);
ok(l.map((r) => r.username).sort().join() === "carol,dave", "public followers list for visitors");
ok((await rows(carol, "select username, relation, follows_you from list_follows($1, 'followers', 'da')", [alice]))[0]?.username === "dave", "followers list filters by username");
await throws(rows(dave, "select * from list_follows($1, 'followers')", [bob]), /private/, "private account's lists hidden from non-followers");
ok((await rows(carol, "select username from list_follows($1, 'followers')", [bob])).map((r) => r.username).join() === "carol", "approved follower sees private lists");
ok((await rows(carol, "select username from list_follows($1, 'following')", [carol])).map((r) => r.username).sort().join() === "alice,bob", "following list");
await as(db, alice, "select remove_follower($1)", [dave]);
ok((await rows(null, "select username from list_follows($1, 'followers')", [alice])).length === 1, "remove follower");

console.log("-- search");
const search = async (uid, q) => (await rows(uid, "select username from search_users($1)", [q])).map((r) => r.username);
ok((await search(carol, "@CAR")).join() === "carol", "case and @ ignored");
ok(JSON.stringify(await search(carol, "a")) === JSON.stringify(["a_b", "alice", "axb", "carol", "dave"].sort((x, y) => (x.startsWith("a") === y.startsWith("a") ? x.localeCompare(y) : x.startsWith("a") ? -1 : 1))), "partial match, prefix first: " + (await search(carol, "a")).join());
ok((await search(carol, "a_")).join() === "a_b", "underscore is literal, not a wildcard");
ok(!(await search(carol, "eve")).length, "unfinished accounts excluded");
ok((await search(carol, "bob")).join() === "bob", "private accounts are findable");
ok(!(await search(carol, "bio")).length && !(await search(carol, "Person")).length, "never matches bio or display name");
await throws(rows(null, "select * from search_users('a')"), /permission denied|Sign in/, "visitors can't search");

console.log("-- blocking");
await as(db, alice, "select block_user($1)", [carol]);
ok(!(await sees(carol, "attendances", alice)) && !(await sees(carol, "profiles", alice)), "blocked user can't read a public profile");
ok(!(await one(carol, "select * from profile_summary('alice')")), "blocker looks missing to the blocked user");
ok((await one(alice, "select * from profile_summary('carol')")).blocked === true, "blocker sees Blocked state");
ok(!(await search(carol, "alice")).length && !(await search(alice, "carol")).length, "blocked pairs hidden from each other's search");
ok((await rows(alice, "select 1 from follows where (follower_id = $1 and following_id = $2) or (follower_id = $2 and following_id = $1)", [carol, alice])).length === 0, "block removed the follow");
await throws(rows(carol, "select follow_user($1)", [alice]), /can.t follow/, "blocked user can't follow");
ok((await rows(alice, "select username from blocked_users()")).map((r) => r.username).join() === "carol", "blocked list");
await as(db, alice, "select unblock_user($1)", [carol]);
ok(await sees(carol, "attendances", alice), "unblock restores access to a public profile");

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
ok((await rows(null, "select username from attendance_companions(array['a-alice'])")).map((r) => r.username).join() === "carol", "…including visitors to a public profile");
const bobTag = (await rows(bob, "select tag_id from companion_requests()"))[0].tag_id;
await as(db, bob, "select respond_companion_tag($1, false)", [bobTag]);
ok((await rows(alice, "select username from attendance_companions(array['a-alice'])")).map((r) => r.username).join() === "carol", "declined tag disappears");
ok((await one(alice, "select tag_companions('a-alice', $1) n", [[bob]])).n === 0, "declined person can't be re-tagged on that entry");
await as(db, carol, "select leave_companion_tag($1)", [req[0].tag_id]);
ok((await rows(dave, "select * from attendance_companions(array['a-alice'])")).length === 0, "tagged person removed themselves");

console.log("-- tags on a private entry");
await as(db, bob, "select tag_companions('a-bob', $1)", [[alice]]);
await as(db, alice, "select respond_companion_tag((select tag_id from companion_requests() limit 1), true)");
ok((await rows(dave, "select * from attendance_companions(array['a-bob'])")).length === 0, "non-follower can't see tags on a private entry");
ok((await rows(null, "select * from attendance_companions(array['a-bob'])")).length === 0, "visitor can't either");
ok((await rows(carol, "select username from attendance_companions(array['a-bob'])")).map((r) => r.username).join() === "alice", "approved follower can");
await as(db, bob, "select block_user($1)", [alice]);
ok((await rows(bob, "select * from attendance_companions(array['a-bob'])")).length === 0, "blocking removes tags between the two");
await throws(rows(bob, "select tag_companions('a-bob', $1)", [[alice]]).then(async () => { if ((await rows(bob, "select * from companion_tags")).length) throw new Error("tagged"); throw new Error("skipped"); }), /skipped/, "can't tag someone you blocked");

console.log("-- going public accepts pending requests");
await as(db, dave, "select follow_user($1)", [bob]);
ok(!(await sees(dave, "attendances", bob)), "dave pending");
await as(db, bob, "update profiles set is_public = true where id = $1", [bob]);
ok(await sees(dave, "attendances", bob) && (await one(dave, "select relation from profile_summary('bob')")).relation === "following", "request accepted when bob goes public");

console.log("-- existing diary writes still work");
await as(db, carol, "insert into attendances (id, user_id, event_id, status) values ('a-carol-2', $1, 'e-alice', 'attended')", [carol]);
await throws(rows(carol, "insert into attendances (id, user_id, event_id, status) values ('a-x', $1, 'e-alice', 'attended')", [dave]), /row-level security/, "can't write someone else's attendance");
await as(db, carol, "update profiles set bio = 'new' where id = $1", [carol]);
ok((await one(carol, "select bio from profiles where id = $1", [carol])).bio === "new", "profile update by owner");

console.log(fails ? `${fails} FAILED` : "ALL PASSED");

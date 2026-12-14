import { as } from "./harness.mjs";
export const U = {
  alice: "00000000-0000-0000-0000-00000000000a", bob: "00000000-0000-0000-0000-00000000000b",
  carol: "00000000-0000-0000-0000-00000000000c", dave: "00000000-0000-0000-0000-00000000000d",
  eve: "00000000-0000-0000-0000-00000000000e", a_b: "00000000-0000-0000-0000-0000000000ab", axb: "00000000-0000-0000-0000-0000000000a8",
};
/** alice, carol, dave, a_b, axb public; bob private; eve hasn't finished Welcome. One show each, plus a private list for alice. */
export async function seed(db) {
  for (const [name, id] of Object.entries(U)) {
    await as(db, "admin", "insert into auth.users (id, email) values ($1, $2)", [id, `${name}@x.test`]);
    await as(db, "admin", "insert into profiles (id, username, display_name, bio, is_public, onboarded) values ($1, $2, $3, $4, $5, $6)",
      [id, name, name[0].toUpperCase() + name.slice(1) + " Person", `bio of ${name}`, name !== "bob", name !== "eve"]);
    await as(db, "admin", "insert into events (id, name, type, city, country, country_code, lat, lng, start_date, source) values ($1, $2, 'concert', 'Lisbon', 'Portugal', 'PT', 0, 0, '2026-05-01', 'manual')", [`e-${name}`, `${name}'s show`]);
    await as(db, "admin", "insert into attendances (id, user_id, event_id, status) values ($1, $2, $3, 'attended')", [`a-${name}`, id, `e-${name}`]);
    await as(db, "admin", "insert into reviews (id, attendance_id, rating, body) values ($1, $2, 4, 'great')", [`r-${name}`, `a-${name}`]);
  }
  await as(db, "admin", "insert into lists (id, user_id, slug, title, is_public) values ('l-priv', $1, 'secret', 'Secret', false), ('l-pub', $1, 'open', 'Open', true)", [U.alice]);
}

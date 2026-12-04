import { createRequire } from "node:module";
import { resolve } from "node:path";
import fs from "node:fs";
import path from "node:path";
const runtime = createRequire(
  resolve(
    process.env.ADMIN_XP_TEST_RUNTIME ?? "../.xp-test-runtime",
    "package.json",
  ),
);
const { PGlite } = runtime("@electric-sql/pglite");
const { pgcrypto } = runtime("@electric-sql/pglite/contrib/pgcrypto");

export async function createEditorialTestDatabase() {
  const root = process.cwd();
  const db = new PGlite({ extensions: { pgcrypto } });

  await db.exec(`
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema extensions; create schema realtime; create schema storage; create schema cron;
create function cron.schedule(text,text,text) returns bigint language sql as $$select 1::bigint$$;
create table auth.users (instance_id uuid,id uuid primary key,aud text,role text,email text,encrypted_password text,email_confirmed_at timestamptz,raw_app_meta_data jsonb,raw_user_meta_data jsonb,created_at timestamptz,last_sign_in_at timestamptz,is_anonymous boolean default false,banned_until timestamptz,deleted_at timestamptz,updated_at timestamptz,confirmation_token text,recovery_token text,email_change_token_new text,email_change text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to anon,authenticated,service_role;
grant execute on function auth.uid() to anon,authenticated,service_role;
create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$ select $$;
`);
  for (const name of fs
    .readdirSync(path.join(root, "supabase/migrations"))
    .sort()) {
    if (name.includes("_jobs.sql")) continue;
    if (
      process.argv.includes("--base-only") &&
      /mastery_xp|welcome_xp_leaderboards/.test(name)
    )
      continue;

    await db.exec(
      fs.readFileSync(path.join(root, "supabase/migrations", name), "utf8"),
    );
  }

  const admin = "91000000-0000-4000-8000-000000000001",
    student = "91000000-0000-4000-8000-000000000002";
  const course = "91000000-0000-4000-8000-000000000003",
    mod = "91000000-0000-4000-8000-000000000004";
  await db.query(
    `insert into auth.users(id,email_confirmed_at,email,raw_user_meta_data) values ($1,now(),'editorial-admin@test.invalid','{"display_name":"Editorial Admin","terms_accepted":true,"terms_version":"2026-10-19-draft-1","privacy_version":"2026-10-19-draft-1","age_declaration":"adult"}'),($2,now(),'editorial-student@test.invalid','{"display_name":"Editorial Student","terms_accepted":true,"terms_version":"2026-10-19-draft-1","privacy_version":"2026-10-19-draft-1","age_declaration":"adult"}')`,
    [admin, student],
  );
  await db.query(
    "insert into public.user_roles(user_id,role) values($1,'admin')",
    [admin],
  );
  await db.query(
    "insert into public.courses(id,code,title) values($1,'ED 101','Editorial test course')",
    [course],
  );
  await db.query(
    "insert into public.modules(id,course_id,title,position) values($1,$2,'Editorial test module',1)",
    [mod, course],
  );
  await db.query(
    "insert into public.lessons(course_id,module_id,position) select $1,$2,n from generate_series(1,131) n",
    [course, mod],
  );
  await db.query(
    `insert into public.lesson_versions(lesson_id,version,title,objective,blocks,estimated_minutes,source_reference) select id,1,'Editorial lesson '||position,'Understand the concept','[{"type":"paragraph","text":"A real explanation."}]',3,'Reviewed source' from public.lessons where module_id=$1`,
    [mod],
  );
  const login = async (uid) => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      uid,
    ]);
    await db.exec("set role authenticated");
  };
  const rpc = async (name, args = []) =>
    (
      await db.query(
        `select public.${name}(${args.map((_, i) => "$" + (i + 1)).join(",")}) result`,
        args,
      )
    ).rows[0].result;

  return { db, admin, student, course, mod, login, rpc };
}

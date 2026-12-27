create table if not exists announcement_reads (
  user_id uuid not null references users(id) on delete cascade,
  announcement_id uuid not null references announcements(id) on delete cascade,
  primary key (user_id, announcement_id)
);

create table if not exists saved_static_resources (
  user_id uuid not null references users(id) on delete cascade,
  slug text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, slug)
);

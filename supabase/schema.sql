create table if not exists trips (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  dates_label text not null default '',
  share_token text unique,
  archived boolean not null default false,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists sections (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  key text not null,
  type text not null check (type in ('itinerary', 'checklist', 'packing', 'notes')),
  title text not null,
  hidden_on_share boolean not null default false,
  sort_order integer not null default 0,
  unique (trip_id, key)
);

create table if not exists checklist_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  section_key text not null,
  parent_id uuid references checklist_items(id) on delete cascade,
  depth integer not null default 0,
  text text not null,
  link_url text,
  done boolean not null default false,
  highlight text not null default 'none' check (highlight in ('none', 'yellow', 'pink', 'green', 'blue')),
  sort_order integer not null default 0
);

create table if not exists days (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  label text not null,
  title text not null default '',
  sort_order integer not null default 0
);

create table if not exists entries (
  id uuid primary key default gen_random_uuid(),
  day_id uuid not null references days(id) on delete cascade,
  start_time text not null default '',
  end_time text not null default '',
  kind text not null default 'activity',
  text text not null,
  note_text text not null default '',
  place_name text not null default '',
  place_url text not null default '',
  place_thumb text,
  highlight text not null default 'none' check (highlight in ('none', 'yellow', 'pink', 'green', 'blue')),
  sort_order integer not null default 0
);

create table if not exists notes (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  section_key text not null default 'notes',
  text text not null,
  highlight text not null default 'none' check (highlight in ('none', 'yellow', 'pink', 'green', 'blue')),
  sort_order integer not null default 0
);

create table if not exists packing_groups (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  name text not null,
  sort_order integer not null default 0
);

create table if not exists packing_items (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references packing_groups(id) on delete cascade,
  parent_id uuid references packing_items(id) on delete cascade,
  depth integer not null default 0,
  text text not null,
  done boolean not null default false,
  highlight text not null default 'none' check (highlight in ('none', 'yellow', 'pink', 'green', 'blue')),
  sort_order integer not null default 0
);

create table if not exists trip_comments (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  target_type text not null check (target_type in ('day', 'entry', 'section', 'trip')),
  target_id text not null,
  author text not null,
  text text not null,
  created_at timestamptz not null default now()
);

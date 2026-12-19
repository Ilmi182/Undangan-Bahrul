create table if not exists public.wedding_messages (
    id bigint generated always as identity primary key,
    name text not null check (char_length(btrim(name)) between 1 and 60),
    message text not null check (char_length(btrim(message)) between 1 and 500),
    created_at timestamptz not null default now()
);

alter table public.wedding_messages enable row level security;

grant select, insert on public.wedding_messages to anon, authenticated;

drop policy if exists "Anyone can read wedding messages" on public.wedding_messages;
create policy "Anyone can read wedding messages"
    on public.wedding_messages
    for select
    to anon, authenticated
    using (true);

drop policy if exists "Anyone can add wedding messages" on public.wedding_messages;
create policy "Anyone can add wedding messages"
    on public.wedding_messages
    for insert
    to anon, authenticated
    with check (true);

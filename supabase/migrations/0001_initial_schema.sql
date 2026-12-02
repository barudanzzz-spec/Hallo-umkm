-- HALLO UMKM initial schema.
-- Apply in Supabase SQL Editor. Review policies before production deployment.

create extension if not exists pgcrypto;

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  name text not null,
  logo_url text,
  business_type text not null default 'general',
  created_at timestamptz not null default now()
);

create table public.business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'cashier'
    check (role in ('owner','admin','manager','cashier')),
  created_at timestamptz not null default now(),
  unique (business_id, user_id)
);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  address text,
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  sku text,
  barcode text,
  cost_price bigint not null default 0 check (cost_price >= 0),
  selling_price bigint not null default 0 check (selling_price >= 0),
  stock_quantity numeric(14,3) not null default 0,
  min_stock numeric(14,3) not null default 0,
  unit text not null default 'pcs',
  image_url text,
  is_active boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (business_id, sku)
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  phone text,
  created_at timestamptz not null default now()
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  phone text,
  address text,
  created_at timestamptz not null default now()
);

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  client_tx_id uuid not null,
  business_id uuid not null references public.businesses(id),
  branch_id uuid references public.branches(id),
  customer_id uuid references public.customers(id),
  invoice_number text not null,
  subtotal bigint not null default 0,
  discount bigint not null default 0,
  total bigint not null default 0,
  status text not null default 'completed'
    check (status in ('draft','completed','cancelled','refunded')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (business_id, client_tx_id),
  unique (business_id, invoice_number)
);

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  quantity numeric(14,3) not null check (quantity > 0),
  unit_price bigint not null check (unit_price >= 0),
  cost_price bigint not null check (cost_price >= 0),
  subtotal bigint not null check (subtotal >= 0)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  method text not null,
  amount bigint not null check (amount >= 0),
  status text not null default 'paid',
  created_at timestamptz not null default now()
);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  branch_id uuid references public.branches(id),
  product_id uuid not null references public.products(id),
  movement_type text not null check (movement_type in ('in','out','adjustment','sale','purchase','return')),
  quantity numeric(14,3) not null,
  reference_id uuid,
  created_at timestamptz not null default now()
);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  supplier_id uuid references public.suppliers(id),
  invoice_number text,
  total bigint not null default 0,
  status text not null default 'received',
  created_at timestamptz not null default now()
);

create table public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  product_id uuid references public.products(id),
  quantity numeric(14,3) not null check (quantity > 0),
  unit_cost bigint not null check (unit_cost >= 0),
  subtotal bigint not null check (subtotal >= 0)
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  branch_id uuid references public.branches(id),
  category text not null,
  description text,
  amount bigint not null check (amount >= 0),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.debts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  customer_id uuid references public.customers(id),
  supplier_id uuid references public.suppliers(id),
  debt_type text not null check (debt_type in ('receivable','payable')),
  amount bigint not null check (amount >= 0),
  paid_amount bigint not null default 0 check (paid_amount >= 0),
  due_date date,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create table public.cash_sessions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  branch_id uuid references public.branches(id),
  employee_id uuid references auth.users(id),
  opening_cash bigint not null default 0,
  closing_cash bigint,
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  user_id uuid references auth.users(id),
  action text not null,
  entity text,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Membership helper: SECURITY INVOKER; policies remain subject to RLS.
create or replace function public.is_business_member(target_business_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_members m
    where m.business_id = target_business_id
      and m.user_id = (select auth.uid())
  )
  or exists (
    select 1
    from public.businesses b
    where b.id = target_business_id
      and b.owner_id = (select auth.uid())
  );
$$;

-- Enable RLS on every exposed table.
alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
alter table public.branches enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.customers enable row level security;
alter table public.suppliers enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.payments enable row level security;
alter table public.stock_movements enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;
alter table public.expenses enable row level security;
alter table public.debts enable row level security;
alter table public.cash_sessions enable row level security;
alter table public.audit_logs enable row level security;

-- Business owner/member can read their business.
create policy "business_read_members" on public.businesses
for select to authenticated
using (owner_id = (select auth.uid()) or public.is_business_member(id));

create policy "business_owner_insert" on public.businesses
for insert to authenticated
with check (owner_id = (select auth.uid()));

create policy "business_owner_update" on public.businesses
for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

-- Membership: members can read membership rows in their business.
create policy "members_read_same_business" on public.business_members
for select to authenticated
using (public.is_business_member(business_id));

-- Business-scoped operational tables.
create policy "branches_member_all" on public.branches
for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

create policy "categories_member_all" on public.categories
for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

create policy "products_member_all" on public.products
for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

create policy "customers_member_all" on public.customers
for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

create policy "suppliers_member_all" on public.suppliers
for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

create policy "sales_member_all" on public.sales
for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

create policy "stock_member_all" on public.stock_movements
for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

create policy "purchases_member_all" on public.purchases
for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

create policy "expenses_member_all" on public.expenses
for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

create policy "debts_member_all" on public.debts
for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

create policy "cash_sessions_member_all" on public.cash_sessions
for all to authenticated
using (public.is_business_member(business_id))
with check (public.is_business_member(business_id));

create policy "audit_logs_member_read" on public.audit_logs
for select to authenticated
using (public.is_business_member(business_id));

-- Child tables are authorized through their parent record.
create policy "sale_items_member_all" on public.sale_items
for all to authenticated
using (exists (
  select 1 from public.sales s
  where s.id = sale_id and public.is_business_member(s.business_id)
))
with check (exists (
  select 1 from public.sales s
  where s.id = sale_id and public.is_business_member(s.business_id)
));

create policy "payments_member_all" on public.payments
for all to authenticated
using (exists (
  select 1 from public.sales s
  where s.id = sale_id and public.is_business_member(s.business_id)
))
with check (exists (
  select 1 from public.sales s
  where s.id = sale_id and public.is_business_member(s.business_id)
));

create policy "purchase_items_member_all" on public.purchase_items
for all to authenticated
using (exists (
  select 1 from public.purchases p
  where p.id = purchase_id and public.is_business_member(p.business_id)
))
with check (exists (
  select 1 from public.purchases p
  where p.id = purchase_id and public.is_business_member(p.business_id)
));

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

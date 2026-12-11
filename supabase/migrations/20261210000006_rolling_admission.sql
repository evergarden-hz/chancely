-- =============================================================================
-- Rolling admission. Many summer programmes accept applications from the day
-- the form opens until places run out, and publish no closing date at all.
-- There is no "typical deadline month" to store for them, so a record tagged
-- 'rolling' is exempt from that rule. It still cannot be "verified" without a
-- deadline (the schema keeps it needs_check), so the UI shows "check the site".
-- =============================================================================

alter table public.opportunities drop constraint opportunities_recurring_month;
alter table public.opportunities add constraint opportunities_recurring_month check (
  application_deadline is not null
  or not is_recurring
  or application_mode <> 'direct'
  or typical_deadline_month is not null
  or 'rolling' = any (tags)
);

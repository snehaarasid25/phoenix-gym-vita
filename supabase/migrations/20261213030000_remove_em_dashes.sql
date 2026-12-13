-- Remove em dashes from owner-visible content (admin panel + website).
update public.site_settings
set hours = replace(replace(hours::text, 'Steam bath — Men', 'Steam bath (Men)'), 'Steam bath — Women', 'Steam bath (Women)')::jsonb,
    updated_at = now()
where id = 1 and hours::text like '%—%';

update public.events set description = 'Quarterly group treks around Sangli for a change of scenery, cardio, teamwork and recovery.', updated_at = now()
where id = 'trekking' and description like '%—%';
update public.events set description = 'Friendly gym cricket matches: conditioning dressed up as a weekend game.', updated_at = now()
where id = 'cricket' and description like '%—%';
update public.events set description = 'Monthly challenges (plank, push-up, step counts and more) with small prizes.', updated_at = now()
where id = 'fitness-challenges' and description like '%—%';
update public.events set description = 'Show up and win: top attendance each month earns gym gifts.', updated_at = now()
where id = 'attendance-comp' and description like '%—%';

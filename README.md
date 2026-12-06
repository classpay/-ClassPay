# ClassPay
Sitio estático (sin compilar): sube el contenido de esta carpeta a la raíz de `main` y activa GitHub Pages (Deploy from a branch → main / root).
- `config.js`: URL y clave publishable de Supabase.
- `supabase/migrations/001_plans_admin_reminders.sql`: planes, panel de administración y avisos (ejecutar en el SQL Editor).
- `supabase/functions/send-deadline-reminders/`: Edge Function que envía los avisos por correo (plan Premium).
- `supabase/migrations/002_cron.sql`: programación diaria (pg_cron).

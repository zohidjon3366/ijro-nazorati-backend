-- Additive; existing tasks remain unopted. Run in one transaction.
BEGIN;
SET LOCAL lock_timeout = '4s';
ALTER TABLE public.tasks
 ADD COLUMN IF NOT EXISTS repeat_monthly boolean NOT NULL DEFAULT false,
 ADD COLUMN IF NOT EXISTS repeat_series_id uuid,
 ADD COLUMN IF NOT EXISTS repeat_month_day smallint;
CREATE UNIQUE INDEX IF NOT EXISTS tasks_repeat_series_due_idx
 ON public.tasks(repeat_series_id,(date_trunc('month',deadline::timestamp)::date)) WHERE repeat_series_id IS NOT NULL;
CREATE OR REPLACE FUNCTION public.ijro_kpi_prepare_repeat() RETURNS trigger
 LANGUAGE plpgsql SET search_path = pg_catalog, public AS $fn$
BEGIN
 IF NOT NEW.repeat_monthly THEN RETURN NEW; END IF;
 IF NEW.deadline IS NULL OR NEW.company_id IS NULL OR NEW.assignee_id IS NULL THEN
   RAISE EXCEPTION 'Takroriy topshiriq uchun korxona, xodim va sana kerak' USING ERRCODE='23514';
 END IF;
 IF TG_OP='INSERT' THEN
   NEW.repeat_series_id := COALESCE(NEW.repeat_series_id,gen_random_uuid());
   NEW.repeat_month_day := COALESCE(NEW.repeat_month_day,EXTRACT(DAY FROM NEW.deadline)::smallint);
 ELSIF NEW.deadline IS DISTINCT FROM OLD.deadline OR NEW.repeat_series_id IS NULL OR NEW.repeat_month_day IS NULL THEN
   NEW.repeat_series_id := COALESCE(NEW.repeat_series_id,gen_random_uuid());
   NEW.repeat_month_day := EXTRACT(DAY FROM NEW.deadline)::smallint;
 END IF;
 IF NEW.repeat_month_day NOT BETWEEN 1 AND 31 THEN RAISE EXCEPTION 'Noto‘g‘ri takrorlanish kuni' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END
$fn$;
CREATE OR REPLACE FUNCTION public.ijro_kpi_spawn_repeat() RETURNS trigger
 LANGUAGE plpgsql SET search_path = pg_catalog, public AS $fn$
DECLARE month_start date; month_end date; next_due date; child uuid; clock_note text;
BEGIN
 IF NOT NEW.repeat_monthly OR NOT NEW.is_active OR OLD.status IN ('Bajarildi','Direktor tasdiqladi') THEN RETURN NEW; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.app_users u WHERE u.id=NEW.assignee_id AND u.is_active)
    OR NOT EXISTS (SELECT 1 FROM public.companies c WHERE c.id=NEW.company_id AND c.is_active) THEN RETURN NEW; END IF;
 month_start := (date_trunc('month',NEW.deadline::timestamp)+interval '1 month')::date;
 month_end := (month_start+interval '1 month - 1 day')::date;
 next_due := month_start + (LEAST(NEW.repeat_month_day,EXTRACT(DAY FROM month_end)::int)-1);
 clock_note := substring(COALESCE(NEW.director_note,'') FROM '\[Soat:[[:space:]]*[0-9]{2}:[0-9]{2}\]');
 INSERT INTO public.tasks(company_id,assignee_id,template_id,title,type,deadline,priority,status,description,director_note,is_quick,is_active,created_by,repeat_monthly,repeat_series_id,repeat_month_day)
 VALUES(NEW.company_id,NEW.assignee_id,NEW.template_id,NEW.title,NEW.type,next_due,NEW.priority,'Yangi',NEW.description,clock_note,NEW.is_quick,true,NEW.created_by,true,NEW.repeat_series_id,NEW.repeat_month_day)
 ON CONFLICT (repeat_series_id,(date_trunc('month',deadline::timestamp)::date)) WHERE repeat_series_id IS NOT NULL DO NOTHING RETURNING id INTO child;
 IF child IS NOT NULL THEN
   INSERT INTO public.task_history(task_id,user_id,action,new_status,note)
   VALUES(child,NULL,'Oylik takroriy topshiriq yaratildi','Yangi',NULL);
 END IF;
 RETURN NEW;
END
$fn$;
DROP TRIGGER IF EXISTS ijro_kpi_prepare_repeat ON public.tasks;
CREATE TRIGGER ijro_kpi_prepare_repeat BEFORE INSERT OR UPDATE OF repeat_monthly,deadline ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.ijro_kpi_prepare_repeat();
DROP TRIGGER IF EXISTS ijro_kpi_spawn_repeat ON public.tasks;
CREATE TRIGGER ijro_kpi_spawn_repeat AFTER UPDATE OF status ON public.tasks FOR EACH ROW
 WHEN (NEW.repeat_monthly AND NEW.status='Bajarildi' AND OLD.status IS DISTINCT FROM NEW.status)
 EXECUTE FUNCTION public.ijro_kpi_spawn_repeat();
NOTIFY pgrst, 'reload schema';
COMMIT;

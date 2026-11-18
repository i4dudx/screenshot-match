CREATE TABLE public.operations (user_id uuid PRIMARY KEY, version integer NOT NULL DEFAULT 0, state jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE ON public.operations TO authenticated;
GRANT ALL ON public.operations TO service_role;
ALTER TABLE public.operations ENABLE ROW LEVEL SECURITY;
CREATE POLICY operations_select ON public.operations FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY operations_insert ON public.operations FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY operations_update ON public.operations FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
REVOKE INSERT, UPDATE ON public.operations FROM authenticated;
DROP POLICY operations_insert ON public.operations;
DROP POLICY operations_update ON public.operations;
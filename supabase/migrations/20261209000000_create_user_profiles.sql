CREATE TABLE public.user_profiles (
  user_id UUID NOT NULL PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  gender TEXT CHECK (gender IS NULL OR gender IN ('male', 'female')),
  birth_date DATE CHECK (birth_date IS NULL OR (birth_date >= DATE '1920-01-01' AND birth_date <= CURRENT_DATE)),
  height_cm NUMERIC(5, 1) CHECK (height_cm IS NULL OR (height_cm >= 50 AND height_cm <= 260)),
  weight_kg NUMERIC(5, 1) CHECK (weight_kg IS NULL OR (weight_kg >= 20 AND weight_kg <= 400)),
  previous_weight_kg NUMERIC(5, 1) CHECK (previous_weight_kg IS NULL OR (previous_weight_kg >= 20 AND previous_weight_kg <= 400)),
  fitness_goal TEXT CHECK (fitness_goal IS NULL OR fitness_goal IN ('lose_weight', 'get_fitter', 'gain_muscles')),
  weight_updated_at TIMESTAMPTZ,
  onboarding_completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_profiles TO service_role;

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
ON public.user_profiles FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own profile"
ON public.user_profiles FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own profile"
ON public.user_profiles FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own profile"
ON public.user_profiles FOR DELETE
TO authenticated
USING (auth.uid() = user_id);


CREATE TYPE public.app_role AS ENUM ('ADMIN', 'TUTOR', 'PARENT');
CREATE TYPE public.tutor_status AS ENUM ('PENDING', 'APPROVED');
CREATE TYPE public.session_status AS ENUM ('SCHEDULED', 'COMPLETED', 'CANCELLED');
CREATE TYPE public.billing_status AS ENUM ('UNPAID', 'PAID');

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.profiles TO anon;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_select_all" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user_roles_select_own" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''))
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'PARENT')
  ON CONFLICT (user_id, role) DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TABLE public.tutor_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  headline TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  subjects TEXT[] NOT NULL DEFAULT '{}',
  locations TEXT[] NOT NULL DEFAULT '{}',
  availability TEXT[] NOT NULL DEFAULT '{}',
  hourly_rate NUMERIC(10,2) NOT NULL DEFAULT 0,
  status tutor_status NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.tutor_profiles TO authenticated;
GRANT SELECT ON public.tutor_profiles TO anon;
GRANT ALL ON public.tutor_profiles TO service_role;
ALTER TABLE public.tutor_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tutor_profiles_public_approved" ON public.tutor_profiles FOR SELECT USING (status = 'APPROVED');
CREATE POLICY "tutor_profiles_own_select" ON public.tutor_profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "tutor_profiles_own_insert" ON public.tutor_profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "tutor_profiles_own_update" ON public.tutor_profiles FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "tutor_profiles_admin_select" ON public.tutor_profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'ADMIN'));
CREATE POLICY "tutor_profiles_admin_update" ON public.tutor_profiles FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'ADMIN')) WITH CHECK (public.has_role(auth.uid(), 'ADMIN'));
CREATE TRIGGER tutor_profiles_set_updated BEFORE UPDATE ON public.tutor_profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.student_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  grade_level TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  subjects_needed TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_profiles TO authenticated;
GRANT ALL ON public.student_profiles TO service_role;
ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "students_parent_all" ON public.student_profiles FOR ALL TO authenticated USING (auth.uid() = parent_id) WITH CHECK (auth.uid() = parent_id);
CREATE POLICY "students_admin_select" ON public.student_profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'ADMIN'));

CREATE TABLE public.sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id UUID NOT NULL REFERENCES public.tutor_profiles(id) ON DELETE RESTRICT,
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE RESTRICT,
  date_time TIMESTAMPTZ NOT NULL,
  duration_minutes INT NOT NULL DEFAULT 60 CHECK (duration_minutes > 0),
  status session_status NOT NULL DEFAULT 'SCHEDULED',
  billing_status billing_status NOT NULL DEFAULT 'UNPAID',
  hourly_rate_snapshot NUMERIC(10,2) NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.sessions TO authenticated;
GRANT ALL ON public.sessions TO service_role;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
CREATE INDEX sessions_tutor_idx ON public.sessions(tutor_id);
CREATE INDEX sessions_student_idx ON public.sessions(student_id);
CREATE INDEX sessions_date_idx ON public.sessions(date_time);

CREATE POLICY "sessions_parent_select" ON public.sessions FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.student_profiles sp WHERE sp.id = sessions.student_id AND sp.parent_id = auth.uid())
);
CREATE POLICY "sessions_parent_insert" ON public.sessions FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM public.student_profiles sp WHERE sp.id = sessions.student_id AND sp.parent_id = auth.uid())
);
CREATE POLICY "sessions_parent_update" ON public.sessions FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.student_profiles sp WHERE sp.id = sessions.student_id AND sp.parent_id = auth.uid())
);
CREATE POLICY "sessions_tutor_select" ON public.sessions FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.tutor_profiles tp WHERE tp.id = sessions.tutor_id AND tp.user_id = auth.uid())
);
CREATE POLICY "sessions_tutor_update" ON public.sessions FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.tutor_profiles tp WHERE tp.id = sessions.tutor_id AND tp.user_id = auth.uid())
);
CREATE POLICY "sessions_admin_select" ON public.sessions FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'ADMIN'));
CREATE POLICY "sessions_admin_update" ON public.sessions FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'ADMIN'));
CREATE TRIGGER sessions_set_updated BEFORE UPDATE ON public.sessions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Now sessions exists, add tutor-can-read-student-for-their-session policy
CREATE POLICY "students_tutor_select" ON public.student_profiles FOR SELECT TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.sessions s
    JOIN public.tutor_profiles tp ON tp.id = s.tutor_id
    WHERE s.student_id = student_profiles.id AND tp.user_id = auth.uid()
  )
);

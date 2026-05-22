CREATE TYPE user_role AS ENUM ('owner', 'lead', 'staff');

CREATE TABLE profiles (
  user_id     uuid PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  full_name   text NOT NULL,
  role        user_role NOT NULL,
  pin_hash    text,
  active      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION auth_role() RETURNS user_role
  LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT role FROM profiles WHERE user_id = auth.uid();
$$;

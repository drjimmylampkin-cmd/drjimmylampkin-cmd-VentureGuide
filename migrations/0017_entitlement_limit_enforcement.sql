-- Enforce organization resource limits at the database boundary.
-- Advisory transaction locks serialize concurrent inserts across API replicas
-- and direct database writers, preventing count-then-insert races.

CREATE OR REPLACE FUNCTION enforce_organization_entitlement_limit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  configured_limit integer;
  configured_value text;
  current_count integer;
  default_limit integer;
  limit_key text;
  violation_message text;
BEGIN
  IF NEW.organization_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Updates that remain in the same organization do not consume a new slot.
  IF TG_OP = 'UPDATE'
     AND OLD.organization_id IS NOT DISTINCT FROM NEW.organization_id THEN
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'organization_members' THEN
    limit_key := 'members';
    default_limit := 3;
    violation_message := 'organization_members_limit_reached';
  ELSIF TG_TABLE_NAME = 'business_plans' THEN
    limit_key := 'businessPlans';
    default_limit := 10;
    violation_message := 'organization_business_plans_limit_reached';
  ELSE
    RAISE EXCEPTION 'Unsupported entitlement trigger table: %', TG_TABLE_NAME;
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(
      'ventureguide:entitlement:' || NEW.organization_id::text,
      0
    )
  );

  -- An INSERT ... ON CONFLICT that targets an existing membership changes no
  -- usage. The advisory lock makes this check safe against concurrent inserts.
  IF TG_TABLE_NAME = 'organization_members' AND EXISTS (
    SELECT 1
    FROM organization_members
    WHERE organization_id = NEW.organization_id
      AND user_id = NEW.user_id
  ) THEN
    RETURN NEW;
  END IF;

  SELECT limits ->> limit_key
  INTO configured_value
  FROM organization_entitlements
  WHERE organization_id = NEW.organization_id
    AND effective_at <= now()
    AND (expires_at IS NULL OR expires_at > now())
  LIMIT 1;

  IF configured_value IS NULL THEN
    configured_limit := default_limit;
  ELSIF configured_value ~ '^[0-9]+$' THEN
    configured_limit := configured_value::integer;
  ELSE
    configured_limit := default_limit;
  END IF;

  IF TG_TABLE_NAME = 'organization_members' THEN
    SELECT count(*)::integer
    INTO current_count
    FROM organization_members
    WHERE organization_id = NEW.organization_id;
  ELSE
    SELECT count(*)::integer
    INTO current_count
    FROM business_plans
    WHERE organization_id = NEW.organization_id;
  END IF;

  IF current_count >= configured_limit THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = violation_message,
      DETAIL = format(
        'Organization %s has reached its %s limit of %s.',
        NEW.organization_id,
        limit_key,
        configured_limit
      );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS organization_members_entitlement_limit
  ON organization_members;
CREATE TRIGGER organization_members_entitlement_limit
BEFORE INSERT OR UPDATE OF organization_id ON organization_members
FOR EACH ROW
EXECUTE FUNCTION enforce_organization_entitlement_limit();

DROP TRIGGER IF EXISTS business_plans_entitlement_limit
  ON business_plans;
CREATE TRIGGER business_plans_entitlement_limit
BEFORE INSERT OR UPDATE OF organization_id ON business_plans
FOR EACH ROW
EXECUTE FUNCTION enforce_organization_entitlement_limit();

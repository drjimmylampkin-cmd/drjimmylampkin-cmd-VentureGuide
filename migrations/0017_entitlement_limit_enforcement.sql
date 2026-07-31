-- Enforce the resource limits that VentureGuide exposes in organization
-- entitlements. Advisory transaction locks make the count-and-insert boundary
-- race-safe across API replicas and direct database writers.

CREATE OR REPLACE FUNCTION enforce_organization_entitlement_limit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  configured_limit integer;
  current_count integer;
  limit_key text;
  violation_message text;
BEGIN
  IF NEW.organization_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'organization_members' THEN
    IF EXISTS (
      SELECT 1
      FROM organization_members
      WHERE organization_id = NEW.organization_id
        AND user_id = NEW.user_id
    ) THEN
      RETURN NEW;
    END IF;
    limit_key := 'members';
    violation_message := 'organization_members_limit_reached';
  ELSIF TG_TABLE_NAME = 'business_plans' THEN
    limit_key := 'businessPlans';
    violation_message := 'organization_business_plans_limit_reached';
  ELSE
    RAISE EXCEPTION 'Unsupported entitlement trigger table: %', TG_TABLE_NAME;
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended('ventureguide:entitlement:' || NEW.organization_id::text, 0)
  );

  SELECT CASE
    WHEN limit_key = 'members'
      THEN COALESCE(NULLIF(limits ->> limit_key, '')::integer, 3)
    ELSE COALESCE(NULLIF(limits ->> limit_key, '')::integer, 10)
  END
  INTO configured_limit
  FROM organization_entitlements
  WHERE organization_id = NEW.organization_id;

  configured_limit := COALESCE(
    configured_limit,
    CASE WHEN limit_key = 'members' THEN 3 ELSE 10 END
  );

  IF configured_limit < 1 THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = violation_message,
      DETAIL = 'The configured organization entitlement limit must be a positive integer.';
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
BEFORE INSERT ON organization_members
FOR EACH ROW
EXECUTE FUNCTION enforce_organization_entitlement_limit();

DROP TRIGGER IF EXISTS business_plans_entitlement_limit
  ON business_plans;
CREATE TRIGGER business_plans_entitlement_limit
BEFORE INSERT ON business_plans
FOR EACH ROW
EXECUTE FUNCTION enforce_organization_entitlement_limit();

-- PORTAL-04: the house manager changes a shift on the roster (who, where, when)
-- instead of removing it and adding it again. The same rules as adding one:
-- closed to a portal session (0091), so the API checks the house manager and
-- writes in the agency's scope, for the facilities they manage only.
GRANT UPDATE ON app.facility_shifts TO tendline_rw;

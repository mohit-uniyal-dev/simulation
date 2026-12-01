-- Days in a row that ended with nothing in the bank; drives the emergency-loan crossroads.
ALTER TABLE sim_states ADD COLUMN debt_days integer NOT NULL DEFAULT 0;

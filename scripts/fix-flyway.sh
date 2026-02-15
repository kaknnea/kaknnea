#!/usr/bin/env bash
# Fix Flyway schema history for failed V21 migration

set -e

# Database configuration from .env or defaults
DB_HOST=${DB_HOST:-localhost}
DB_PORT=${DB_PORT:-3310}
DB_NAME=${DB_NAME:-kaknnea_pos}
DB_USER=${DB_USER:-kaknnea}
DB_PASSWORD=${DB_PASSWORD:-kaknnea}

echo "🔧 Fixing Flyway schema history..."
echo "Database: $DB_NAME on $DB_HOST:$DB_PORT"

# Connect and fix the schema history
mysql -h $DB_HOST -P $DB_PORT -u $DB_USER -p$DB_PASSWORD $DB_NAME << EOF

-- Delete the failed V21 migration record
DELETE FROM flyway_schema_history 
WHERE version = 21 AND success = 0;

-- Verify the fix
SELECT version, description, success, installed_on 
FROM flyway_schema_history 
WHERE version >= 19 
ORDER BY version;

EOF

echo "✅ Flyway schema history repaired!"
echo ""
echo "Next steps:"
echo "1. Run: cd backend && ./mvnw clean compile"
echo "2. Run: ./mvnw spring-boot:run"
echo "3. Backend should start successfully"

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const DIRECT_URL = process.env.DIRECT_URL || 'postgresql://neondb_owner:npg_C5WoN4KvXbMO@ep-lingering-shadow-biae94uc.c-5.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';

const pool = new Pool({
  connectionString: DIRECT_URL,
  ssl: { rejectUnauthorized: false },
});

function splitSqlStatements(sql) {
  const statements = [];
  let current = '';
  let inDollarQuote = false;
  let dollarTag = '';
  let i = 0;

  while (i < sql.length) {
    // Check for dollar quote start/end
    if (sql[i] === '$') {
      const rest = sql.substring(i);
      const dollarMatch = rest.match(/^\$(\w*)\$/);
      if (dollarMatch) {
        if (!inDollarQuote) {
          inDollarQuote = true;
          dollarTag = dollarMatch[1];
          current += dollarMatch[0];
          i += dollarMatch[0].length;
          continue;
        } else if (dollarMatch[1] === dollarTag) {
          inDollarQuote = false;
          dollarTag = '';
          current += dollarMatch[0];
          i += dollarMatch[0].length;
          continue;
        }
      }
    }

    // Skip comments outside dollar quotes
    if (!inDollarQuote && sql[i] === '-' && i + 1 < sql.length && sql[i + 1] === '-') {
      // Skip to end of line
      while (i < sql.length && sql[i] !== '\n') i++;
      current += '\n';
      i++;
      continue;
    }

    // Split on semicolon outside dollar quotes
    if (!inDollarQuote && sql[i] === ';') {
      current += ';';
      const trimmed = current.trim();
      if (trimmed.length > 0) {
        statements.push(trimmed);
      }
      current = '';
      i++;
      continue;
    }

    current += sql[i];
    i++;
  }

  // Add remaining
  const trimmed = current.trim();
  if (trimmed.length > 0) {
    statements.push(trimmed);
  }

  return statements;
}

async function runMigration() {
  const client = await pool.connect();
  try {
    const sqlPath = path.join(__dirname, '..', 'prisma', 'migrations', '20261218000000_init_schema', 'migration.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    
    const statements = splitSqlStatements(sql);
    
    console.log(`Found ${statements.length} SQL statements to execute`);
    
    let success = 0;
    let failed = 0;
    
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i];
      try {
        await client.query(stmt);
        console.log(`[${i + 1}/${statements.length}] OK: ${stmt.substring(0, 70)}...`);
        success++;
      } catch (err) {
        console.error(`[${i + 1}/${statements.length}] FAIL: ${stmt.substring(0, 70)}...`);
        console.error(`  Error: ${err.message}`);
        failed++;
      }
    }
    
    console.log(`\nMigration completed: ${success} succeeded, ${failed} failed`);
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration().catch(err => {
  console.error('Migration script error:', err);
  process.exit(1);
});
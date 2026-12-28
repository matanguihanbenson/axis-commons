export function migrate(storage:DurableObjectStorage) {
  const sql=storage.sql;
  storage.transactionSync(()=>{
    sql.exec("CREATE TABLE IF NOT EXISTS schema_version (version INTEGER PRIMARY KEY)");
    const version=sql.exec<{v:number|null}>("SELECT MAX(version) v FROM schema_version").one().v;
    if(version===1) return;
    if(version!==null) throw Error("Unsupported pilot database version. Restore a compatible Worker.");
    sql.exec(`
      CREATE TABLE accounts (
        id TEXT PRIMARY KEY, handle TEXT UNIQUE NOT NULL COLLATE NOCASE,
        banned INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE redeemed (digest TEXT PRIMARY KEY, expires INTEGER NOT NULL);
      CREATE INDEX redeemed_expiry ON redeemed(expires);
      CREATE TABLE passkeys (
        id TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES accounts(id),
        public_key BLOB NOT NULL, counter INTEGER NOT NULL
      );
      CREATE INDEX member_keys ON passkeys(member);
      CREATE TABLE recovery (digest TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES accounts(id));
      CREATE INDEX member_recovery ON recovery(member);
      CREATE TABLE sessions (
        digest TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES accounts(id), expires INTEGER NOT NULL
      );
      CREATE INDEX member_sessions ON sessions(member);
      CREATE INDEX session_expiry ON sessions(expires);
      CREATE TABLE ceremonies (id TEXT PRIMARY KEY, payload TEXT NOT NULL, expires INTEGER NOT NULL);
      CREATE INDEX ceremony_expiry ON ceremonies(expires);
      CREATE TABLE progress (name TEXT PRIMARY KEY, body TEXT NOT NULL);
      CREATE TABLE seats (
        seat TEXT PRIMARY KEY, member TEXT UNIQUE NOT NULL REFERENCES accounts(id), held_until INTEGER
      );
      CREATE TABLE awards (
        member TEXT NOT NULL REFERENCES accounts(id), stamp TEXT NOT NULL, PRIMARY KEY(member,stamp)
      );
      INSERT INTO schema_version VALUES (1);
    `);
  });
}

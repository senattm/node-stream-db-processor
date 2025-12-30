const sqlite3 = require("sqlite3");
let db;

function connect(dbPath = "users.db") {
  db = new sqlite3.Database(dbPath);
  
  db.run("PRAGMA journal_mode = WAL");
  db.run("PRAGMA synchronous = NORMAL");
  db.run("PRAGMA cache_size = 10000");
  db.run("PRAGMA temp_store = MEMORY");
}

function setupTable() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run("DROP TABLE IF EXISTS users");
      db.run(
        `CREATE TABLE users (
          id INTEGER PRIMARY KEY,
          first_name TEXT NOT NULL,
          last_name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          phone TEXT,
          birth_date TEXT,
          city TEXT,
          salary INTEGER
        )`,
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  });
}

function insertBatch(batch) {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run("BEGIN TRANSACTION");

      const stmt = db.prepare(
        "INSERT INTO users VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      );

      batch.forEach((line) => {
        const cols = line.split(",");
        if (cols.length === 8) {
          stmt.run(cols[0], cols[1], cols[2], cols[3], cols[4], cols[5], cols[6], cols[7]);
        }
      });

      stmt.finalize();

      db.run("COMMIT", (err) => {
        if (err && !err.message.includes("no transaction is active")) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  });
}

function createIndexes() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run("CREATE INDEX idx_email ON users(email)");
      db.run("CREATE INDEX idx_city ON users(city)");
      db.run("CREATE INDEX idx_salary ON users(salary)", (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  });
}

function closeConnection() {
  return new Promise((resolve, reject) => {
    db.close((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

module.exports = {
  connect,
  setupTable,
  insertBatch,
  createIndexes,
  closeConnection
};
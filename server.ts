import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";
import session from "express-session";
import bcrypt from "bcryptjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("servicehub.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT,
    role TEXT DEFAULT 'user',
    balance INTEGER DEFAULT 10000
  );

  CREATE TABLE IF NOT EXISTS services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    charge INTEGER,
    description TEXT,
    category TEXT
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    service_id INTEGER,
    service_name TEXT,
    amount INTEGER,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

// Seed initial data if empty
const serviceCount = db.prepare("SELECT count(*) as count FROM services").get() as { count: number };
if (serviceCount.count === 0) {
  const insertService = db.prepare("INSERT INTO services (name, charge, description, category) VALUES (?, ?, ?, ?)");
  insertService.run('ওয়েব ডিজাইন', 5000, 'আধুনিক এবং রেসপনসিভ ওয়েবসাইট ডিজাইন।', 'Development');
  insertService.run('লোগো ডিজাইন', 1500, 'আপনার ব্র্যান্ডের জন্য প্রফেশনাল লোগো।', 'Design');
  insertService.run('এসইও (SEO)', 2000, 'সার্চ ইঞ্জিনে আপনার সাইটের র‍্যাঙ্কিং বৃদ্ধি।', 'Marketing');
  insertService.run('কন্টেন্ট রাইটিং', 1000, 'উচ্চমানের আর্টিকেল এবং ব্লগ পোস্ট রাইটিং।', 'Writing');
  insertService.run('ফেসবুক মার্কেটিং', 3000, 'টার্গেটেড অডিয়েন্সের কাছে পৌঁছানোর জন্য অ্যাড ক্যাম্পেইন।', 'Marketing');
  insertService.run('অ্যাপ ডেভেলপমেন্ট', 10000, 'অ্যান্ড্রয়েড এবং আইওএস অ্যাপ ডেভেলপমেন্ট।', 'Development');
}

// Seed initial admin if empty
const adminExists = db.prepare("SELECT * FROM users WHERE role = 'admin'").get();
if (!adminExists) {
  const hashedPassword = bcrypt.hashSync('admin123', 10);
  db.prepare("INSERT INTO users (username, password, role, balance) VALUES (?, ?, ?, ?)").run('admin', hashedPassword, 'admin', 0);
}

declare module 'express-session' {
  interface SessionData {
    userId: number;
    username: string;
    role: string;
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());
  app.use(session({
    secret: "servicehub-secret-key",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: false, // Set to true if using https
      maxAge: 1000 * 60 * 60 * 24 // 24 hours
    }
  }));

  // Auth Routes
  app.post("/api/auth/signup", async (req, res) => {
    const { username, password } = req.body;
    try {
      const hashedPassword = await bcrypt.hash(password, 10);
      const result = db.prepare("INSERT INTO users (username, password, role, balance) VALUES (?, ?, ?, ?)").run(username, hashedPassword, 'user', 10000);
      req.session.userId = result.lastInsertRowid as number;
      req.session.username = username;
      req.session.role = 'user';
      res.json({ success: true, user: { username, role: 'user' } });
    } catch (error) {
      res.status(400).json({ error: "Username already exists" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    const { username, password } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE username = ?").get(username) as any;
    if (user && await bcrypt.compare(password, user.password)) {
      req.session.userId = user.id;
      req.session.username = user.username;
      req.session.role = user.role;
      res.json({ success: true, user: { username: user.username, role: user.role } });
    } else {
      res.status(401).json({ error: "Invalid credentials" });
    }
  });

  app.get("/api/auth/me", (req, res) => {
    if (req.session.userId) {
      res.json({ user: { username: req.session.username, role: req.session.role } });
    } else {
      res.status(401).json({ error: "Not authenticated" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy(() => {
      res.json({ success: true });
    });
  });

  // Protected API Routes
  const isAuthenticated = (req: any, res: any, next: any) => {
    if (req.session.userId) next();
    else res.status(401).json({ error: "Unauthorized" });
  };

  const isAdmin = (req: any, res: any, next: any) => {
    if (req.session.role === 'admin') next();
    else res.status(403).json({ error: "Forbidden" });
  };

  app.get("/api/services", isAuthenticated, (req, res) => {
    const services = db.prepare("SELECT * FROM services").all();
    res.json(services);
  });

  app.get("/api/user/balance", isAuthenticated, (req, res) => {
    const user = db.prepare("SELECT balance FROM users WHERE id = ?").get(req.session.userId) as { balance: number };
    res.json({ balance: user.balance });
  });

  // Admin only: Add balance to a specific user
  app.post("/api/admin/add-balance", isAuthenticated, isAdmin, (req, res) => {
    const { username, amount } = req.body;
    const user = db.prepare("SELECT id FROM users WHERE username = ?").get(username) as { id: number };
    
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    db.prepare("UPDATE users SET balance = balance + ? WHERE id = ?").run(amount, user.id);
    res.json({ success: true });
  });

  app.post("/api/orders", isAuthenticated, (req, res) => {
    const { serviceId, serviceName, amount } = req.body;
    const user = db.prepare("SELECT balance FROM users WHERE id = ?").get(req.session.userId) as { balance: number };
    
    if (user.balance < amount) {
      return res.status(400).json({ error: "Insufficient balance" });
    }

    const transaction = db.transaction(() => {
      db.prepare("UPDATE users SET balance = balance - ? WHERE id = ?").run(amount, req.session.userId);
      db.prepare("INSERT INTO orders (user_id, service_id, service_name, amount) VALUES (?, ?, ?, ?)").run(req.session.userId, serviceId, serviceName, amount);
    });

    transaction();
    
    const updatedUser = db.prepare("SELECT balance FROM users WHERE id = ?").get(req.session.userId) as { balance: number };
    res.json({ success: true, balance: updatedUser.balance });
  });

  app.get("/api/orders/user", isAuthenticated, (req, res) => {
    const orders = db.prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY timestamp DESC").all(req.session.userId);
    res.json(orders);
  });

  app.get("/api/admin/orders", isAuthenticated, isAdmin, (req, res) => {
    const orders = db.prepare(`
      SELECT orders.*, users.username 
      FROM orders 
      JOIN users ON orders.user_id = users.id 
      ORDER BY timestamp DESC
    `).all();
    res.json(orders);
  });

  app.get("/api/admin/users", isAuthenticated, isAdmin, (req, res) => {
    const users = db.prepare("SELECT id, username, role, balance FROM users WHERE role = 'user'").all();
    res.json(users);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

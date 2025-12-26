const express = require("express");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const db = require("./db");

const app = express();
const PORT = 3000;

// ====== VIEW ENGINE (EJS) ======
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// ====== UPLOAD KLASÖRÜ ======
const uploadDir = path.join(__dirname, "uploads");
fs.mkdirSync(uploadDir, { recursive: true });

// ====== MULTER (PDF UPLOAD) ======
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const safeName = Date.now() + "-" + file.originalname.replace(/\s+/g, "_");
    cb(null, safeName);
  }
});
const upload = multer({ storage });

// ====== MIDDLEWARE ======
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(uploadDir));


// ===================== HOME (INDEX.EJS) =====================

app.get("/", (req, res) => {
  console.log("GET /");
  res.render("index");   // views/index.ejs
});


// ===================== REGISTER =====================

// ===================== REGISTER =====================

app.get("/register", (req, res) => {
  console.log("GET /register");
  res.render("register", { error: null });
});


app.post("/register", (req, res) => {
  console.log("POST /register");
  const { name, email, password } = req.body;

  const allowedDomainPattern = /@ogr\.mehmetakif\.edu\.tr$/;
  if (!allowedDomainPattern.test(email)) {
    return res.render("register", {
      error: "Sadece @ogr.mehmetakif.edu.tr uzantılı mail ile kayıt olabilirsin."
    });
  }

  const query = "INSERT INTO users (name, email, password) VALUES (?, ?, ?)";
  db.run(query, [name, email, password], function (err) {
    if (err) {
      console.error("DB error on register:", err);
      return res.render("register", {
        error: "Bu email zaten kayıtlı."
      });
    }

    res.redirect("/login");
  });
});

// ===================== LOGIN =====================

app.get("/login", (req, res) => {
  console.log("GET /login");
  res.render("login", { error: null });
});

app.post("/login", (req, res) => {
  console.log("POST /login");
  const { email, password } = req.body;

  const query = "SELECT * FROM users WHERE email = ? AND password = ?";
  db.get(query, [email, password], (err, user) => {
    if (err) {
      console.error("DB error on login:", err);
      return res.render("login", {
        error: "Bir hata oluştu."
      });
    }

    if (!user) {
      return res.render("login", {
        error: "Email veya şifre hatalı."
      });
    }

    res.redirect("/notes");
  });
});


// ===================== UPLOAD NOTE (PDF) =====================

// ===================== UPLOAD NOTE (PDF) =====================
// ===================== UPLOAD NOTE (PDF) =====================

app.get("/upload", (req, res) => {
  console.log("GET /upload");
  res.render("upload", { error: null, success: null });
});

app.post("/upload", upload.single("file"), (req, res) => {
  console.log("POST /upload");
  const { title, course, email } = req.body;
  const file = req.file;

  if (!file) {
    return res.render("upload", {
      error: "Herhangi bir dosya seçilmedi.",
      success: null
    });
  }

  const now = new Date().toISOString();
  const query =
    "INSERT INTO notes (title, course, filename, uploaded_by, uploaded_at) VALUES (?, ?, ?, ?, ?)";

  db.run(query, [title, course || "", file.filename, email, now], function (err) {
    if (err) {
      console.error("DB error on upload:", err);
      return res.render("upload", {
        error: "Veritabanı hatası. Daha sonra tekrar dene.",
        success: null
      });
    }

    return res.render("upload", {
      error: null,
      success: "Not başarıyla yüklendi! Notlar sayfasından görüntüleyebilirsin."
    });
  });
});

// ===================== LIST NOTES =====================

app.get("/notes", (req, res) => {
  console.log("GET /notes");
  const { course } = req.query;
  let query = "SELECT * FROM notes";
  const params = [];

  if (course && course.trim() !== "") {
    query += " WHERE course LIKE ?";
    params.push("%" + course + "%");
  }

  query += " ORDER BY uploaded_at DESC";

  db.all(query, params, (err, rows) => {
    if (err) {
      console.error("DB error on notes:", err);
      return res.send("Veritabanı hatası (notes).");
    }

    const notes = rows.map((note) => {
      return {
        id: note.id,
        title: note.title,
        content: `
          <strong>Ders:</strong> ${note.course || "-"}<br>
          <strong>Dosya:</strong> <a href="/uploads/${note.filename}" target="_blank">${note.filename}</a><br>
          <strong>Yükleyen:</strong> ${note.uploaded_by}<br>
          <strong>Yüklendi:</strong> ${note.uploaded_at}
        `,
        createdAt: note.uploaded_at,
        updatedAt: null,
        tags: note.course ? [note.course] : []
      };
    });

    res.render("notes", {
      notes,
      query: course || "",
      user: null
    });
  });
});


// ===================== SERVER START =====================

app.listen(PORT, () => {
  console.log("Not Defterim server running at http://localhost:" + PORT);
});

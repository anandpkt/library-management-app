import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";

const { PORT = 5001, MONGO_URI, CLIENT_ORIGIN = "http://localhost:5174" } = process.env;

if (!MONGO_URI) {
  console.error("MONGO_URI is missing. Add it to the .env file.");
  process.exit(1);
}

/* ---------- Helpers ---------- */
class HttpError extends Error {
  constructor(status, message, errors = {}) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const checkId = (req, _res, next) =>
  mongoose.isValidObjectId(req.params.id) ? next() : next(new HttpError(400, "Invalid id."));

// Return `id` instead of `_id` so the React frontend gets a simple shape
const jsonOptions = {
  virtuals: true,
  versionKey: false,
  transform: (_doc, ret) => {
    delete ret._id;
    return ret;
  },
};

/* ---------- Models ---------- */
const CATEGORIES = ["Fiction", "Non-Fiction", "Science", "Technology", "History", "Biography", "Children"];

const bookSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, "Title is required."], trim: true, maxlength: 150 },
    author: { type: String, required: [true, "Author is required."], trim: true, maxlength: 100 },
    isbn: {
      type: String,
      required: [true, "ISBN is required."],
      trim: true,
      uppercase: true,
      unique: true,
      match: [/^[0-9X-]{10,17}$/, "Enter a valid ISBN (10 to 13 digits, hyphens allowed)."],
    },
    category: { type: String, enum: { values: CATEGORIES, message: "Invalid category." }, required: [true, "Category is required."] },
    totalCopies: { type: Number, required: [true, "Total copies is required."], min: [1, "At least 1 copy is required."] },
    availableCopies: { type: Number, required: true, min: 0 },
  },
  { timestamps: true, toJSON: jsonOptions }
);

const loanSchema = new mongoose.Schema(
  {
    book: { type: mongoose.Schema.Types.ObjectId, ref: "Book", required: true, index: true },
    borrowerName: { type: String, required: [true, "Borrower name is required."], trim: true, maxlength: 80 },
    borrowerId: { type: String, required: [true, "Borrower ID is required."], trim: true, maxlength: 40 },
    issuedAt: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true },
    returnedAt: { type: Date, default: null },
  },
  { timestamps: true, toJSON: jsonOptions }
);

const Book = mongoose.model("Book", bookSchema);
const Loan = mongoose.model("Loan", loanSchema);

const BOOK_FIELDS = ["title", "author", "isbn", "category"];

function pickBook(body = {}) {
  const data = {};
  for (const f of BOOK_FIELDS) if (body[f] !== undefined) data[f] = body[f];
  if (body.totalCopies !== undefined) {
    const n = Number(body.totalCopies);
    if (!Number.isInteger(n) || n < 1) {
      throw new HttpError(400, "Validation failed.", { totalCopies: "Enter a whole number of 1 or more." });
    }
    data.totalCopies = n;
  }
  return data;
}

/* ---------- App ---------- */
const app = express();
app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

/* ----- Books ----- */
// List books (optional ?search=, ?category=, ?available=true)
app.get(
  "/api/books",
  asyncHandler(async (req, res) => {
    const { search, category, available } = req.query;
    const filter = {};
    if (category && category !== "All") filter.category = String(category);
    if (available === "true") filter.availableCopies = { $gt: 0 };
    if (search) {
      const rx = new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ title: rx }, { author: rx }, { isbn: rx }];
    }
    res.json(await Book.find(filter).sort({ title: 1 }));
  })
);

app.get(
  "/api/books/:id",
  checkId,
  asyncHandler(async (req, res) => {
    const book = await Book.findById(req.params.id);
    if (!book) throw new HttpError(404, "Book not found.");
    res.json(book);
  })
);

app.post(
  "/api/books",
  asyncHandler(async (req, res) => {
    const data = pickBook(req.body);
    const book = await Book.create({ ...data, availableCopies: data.totalCopies });
    res.status(201).json(book);
  })
);

app.put(
  "/api/books/:id",
  checkId,
  asyncHandler(async (req, res) => {
    const book = await Book.findById(req.params.id);
    if (!book) throw new HttpError(404, "Book not found.");

    const data = pickBook(req.body);
    const issued = await Loan.countDocuments({ book: book._id, returnedAt: null });
    if (data.totalCopies !== undefined && data.totalCopies < issued) {
      throw new HttpError(400, "Validation failed.", {
        totalCopies: `${issued} cop${issued === 1 ? "y is" : "ies are"} currently issued.`,
      });
    }

    book.set(data);
    book.availableCopies = book.totalCopies - issued;
    await book.save();
    res.json(book);
  })
);

app.delete(
  "/api/books/:id",
  checkId,
  asyncHandler(async (req, res) => {
    const book = await Book.findById(req.params.id);
    if (!book) throw new HttpError(404, "Book not found.");

    const issued = await Loan.countDocuments({ book: book._id, returnedAt: null });
    if (issued > 0) {
      throw new HttpError(409, "This book has copies that are still issued. Return them before deleting.");
    }

    await Loan.deleteMany({ book: book._id });
    await book.deleteOne();
    res.json({ message: "Book deleted.", id: req.params.id });
  })
);

/* ----- Issue and return ----- */
app.post(
  "/api/books/:id/issue",
  checkId,
  asyncHandler(async (req, res) => {
    const borrowerName = String(req.body.borrowerName ?? "").trim();
    const borrowerId = String(req.body.borrowerId ?? "").trim();
    const days = req.body.days === undefined ? 14 : Number(req.body.days);

    const errors = {};
    if (!borrowerName) errors.borrowerName = "Enter the borrower's name.";
    if (!borrowerId) errors.borrowerId = "Enter the borrower's ID.";
    if (!Number.isInteger(days) || days < 1 || days > 60) errors.days = "Enter a number of days from 1 to 60.";
    if (Object.keys(errors).length) throw new HttpError(400, "Validation failed.", errors);

    // Take one copy atomically so two requests cannot issue the last copy twice
    const book = await Book.findOneAndUpdate(
      { _id: req.params.id, availableCopies: { $gt: 0 } },
      { $inc: { availableCopies: -1 } },
      { new: true }
    );
    if (!book) {
      const exists = await Book.exists({ _id: req.params.id });
      throw exists
        ? new HttpError(409, "No copies of this book are available right now.")
        : new HttpError(404, "Book not found.");
    }

    try {
      const loan = await Loan.create({
        book: book._id,
        borrowerName,
        borrowerId,
        dueDate: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
      });
      await loan.populate("book", "title author isbn");
      res.status(201).json(loan);
    } catch (err) {
      await Book.updateOne({ _id: book._id }, { $inc: { availableCopies: 1 } }); // put the copy back
      throw err;
    }
  })
);

// List loans (?status=active | returned | all)
app.get(
  "/api/loans",
  asyncHandler(async (req, res) => {
    const { status = "all" } = req.query;
    const filter = {};
    if (status === "active") filter.returnedAt = null;
    if (status === "returned") filter.returnedAt = { $ne: null };
    res.json(await Loan.find(filter).sort({ issuedAt: -1 }).populate("book", "title author isbn"));
  })
);

app.post(
  "/api/loans/:id/return",
  checkId,
  asyncHandler(async (req, res) => {
    const loan = await Loan.findOneAndUpdate(
      { _id: req.params.id, returnedAt: null },
      { returnedAt: new Date() },
      { new: true }
    );
    if (!loan) {
      const exists = await Loan.exists({ _id: req.params.id });
      throw exists ? new HttpError(409, "This book was already returned.") : new HttpError(404, "Loan not found.");
    }

    await Book.updateOne({ _id: loan.book }, { $inc: { availableCopies: 1 } });
    await loan.populate("book", "title author isbn");
    res.json(loan);
  })
);

/* ---------- Errors ---------- */
app.use((_req, res) => res.status(404).json({ message: "Route not found." }));

app.use((err, _req, res, _next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message, errors: err.errors });
  }
  if (err.name === "ValidationError") {
    const errors = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
    return res.status(400).json({ message: "Validation failed.", errors });
  }
  if (err.code === 11000) {
    const message = "A book with this ISBN already exists.";
    return res.status(409).json({ message, errors: { isbn: message } });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Request body is not valid JSON." });
  }
  console.error(err);
  res.status(500).json({ message: "Something went wrong on the server." });
});

/* ---------- Start ---------- */
mongoose
  .connect(MONGO_URI)
  .then(async () => {
    await Book.init(); // make sure the unique ISBN index exists
    console.log("Connected to MongoDB");
    app.listen(PORT, "0.0.0.0", () => {console.log(`Library server running on port ${PORT}`)});
  })
  .catch((err) => {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  });

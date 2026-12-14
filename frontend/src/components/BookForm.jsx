import { useEffect, useState } from "react";
import { CATEGORIES, EMPTY_BOOK } from "../constants.js";

const toForm = (book) => ({
  title: book.title,
  author: book.author,
  isbn: book.isbn,
  category: book.category,
  totalCopies: String(book.totalCopies),
});

function validate(form, books, editingId) {
  const errors = {};
  if (!form.title.trim()) errors.title = "Enter the book title.";
  if (!form.author.trim()) errors.author = "Enter the author's name.";
  const isbn = form.isbn.trim().toUpperCase();
  if (!/^[0-9X-]{10,17}$/.test(isbn)) errors.isbn = "Enter a valid ISBN (10 to 13 digits).";
  else if (books.some((b) => b.id !== editingId && b.isbn === isbn))
    errors.isbn = "A book with this ISBN already exists.";
  const copies = Number(form.totalCopies);
  if (!Number.isInteger(copies) || copies < 1) errors.totalCopies = "Enter a whole number of 1 or more.";
  return errors;
}

export default function BookForm({ books, editing, onSubmit, onCancel }) {
  const [form, setForm] = useState(EMPTY_BOOK);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(editing ? toForm(editing) : EMPTY_BOOK);
    setErrors({});
  }, [editing]);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const found = validate(form, books, editing?.id);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    const result = await onSubmit({
      title: form.title.trim(),
      author: form.author.trim(),
      isbn: form.isbn.trim().toUpperCase(),
      category: form.category,
      totalCopies: Number(form.totalCopies),
    });
    setSaving(false);

    if (result.ok) {
      setForm(EMPTY_BOOK);
      setErrors({});
    } else {
      setErrors(result.errors);
    }
  };

  const field = (name, label, props = {}) => (
    <label className="field">
      <span>{label}</span>
      <input name={name} value={form[name]} onChange={change} {...props} />
      {errors[name] && <small className="error">{errors[name]}</small>}
    </label>
  );

  return (
    <form className="panel form" onSubmit={submit} noValidate>
      <h2>{editing ? "Edit book" : "Add book"}</h2>
      {field("title", "Title")}
      {field("author", "Author")}
      {field("isbn", "ISBN", { placeholder: "978-0-13-468599-1" })}

      <label className="field">
        <span>Category</span>
        <select name="category" value={form.category} onChange={change}>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        {errors.category && <small className="error">{errors.category}</small>}
      </label>

      {field("totalCopies", "Total copies", { type: "number", min: 1, step: 1 })}

      <div className="actions">
        <button type="submit" className="btn primary" disabled={saving}>
          {saving ? "Saving..." : editing ? "Save changes" : "Add book"}
        </button>
        {editing && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

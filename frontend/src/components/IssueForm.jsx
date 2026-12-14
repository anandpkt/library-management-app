import { useEffect, useState } from "react";
import { EMPTY_ISSUE } from "../constants.js";

export default function IssueForm({ book, onSubmit, onCancel }) {
  const [form, setForm] = useState(EMPTY_ISSUE);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(EMPTY_ISSUE);
    setErrors({});
  }, [book]);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!form.borrowerName.trim()) found.borrowerName = "Enter the borrower's name.";
    if (!form.borrowerId.trim()) found.borrowerId = "Enter the borrower's ID.";
    const days = Number(form.days);
    if (!Number.isInteger(days) || days < 1 || days > 60) found.days = "Enter a number of days from 1 to 60.";
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    const result = await onSubmit({
      borrowerName: form.borrowerName.trim(),
      borrowerId: form.borrowerId.trim(),
      days,
    });
    setSaving(false);
    if (!result.ok) setErrors(result.errors);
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
      <h2>Issue book</h2>
      <div className="issue-book">
        <strong>{book.title}</strong>
        <span className="muted">{book.author}</span>
        <span className="muted">{book.availableCopies} of {book.totalCopies} copies available</span>
      </div>
      {field("borrowerName", "Borrower name")}
      {field("borrowerId", "Borrower ID")}
      {field("days", "Loan period (days)", { type: "number", min: 1, max: 60, step: 1 })}

      <div className="actions">
        <button type="submit" className="btn primary" disabled={saving}>
          {saving ? "Issuing..." : "Issue book"}
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

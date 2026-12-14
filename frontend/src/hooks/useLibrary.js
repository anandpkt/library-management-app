import { useCallback, useEffect, useState } from "react";
import { API_URL } from "../constants.js";

async function request(path, options) {
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
  } catch {
    throw new Error("Cannot reach the server. Make sure the backend is running.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || "Request failed.");
    err.errors = data.errors || {};
    throw err;
  }
  return data;
}

export default function useLibrary() {
  const [books, setBooks] = useState([]);
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [b, l] = await Promise.all([request("/books"), request("/loans")]);
      setBooks(b);
      setLoans(l);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Runs an action, then reloads books and loans so counts always match the server.
  // Returns { ok, errors } so forms know whether to reset or show field errors.
  const act = async (fn) => {
    setError("");
    try {
      await fn();
      await load();
      return { ok: true, errors: {} };
    } catch (e) {
      const errors = e.errors || {};
      if (Object.keys(errors).length === 0) setError(e.message);
      return { ok: false, errors };
    }
  };

  const send = (path, method, body) =>
    request(path, { method, body: body ? JSON.stringify(body) : undefined });

  return {
    books,
    loans,
    loading,
    error,
    addBook: (data) => act(() => send("/books", "POST", data)),
    updateBook: (id, data) => act(() => send(`/books/${id}`, "PUT", data)),
    deleteBook: (id) => act(() => send(`/books/${id}`, "DELETE")),
    issueBook: (id, data) => act(() => send(`/books/${id}/issue`, "POST", data)),
    returnLoan: (id) => act(() => send(`/loans/${id}/return`, "POST")),
  };
}

import { useMemo, useState } from "react";
import useLibrary from "./hooks/useLibrary.js";
import BookForm from "./components/BookForm.jsx";
import IssueForm from "./components/IssueForm.jsx";
import BookTable from "./components/BookTable.jsx";
import LoanTable from "./components/LoanTable.jsx";
import { CATEGORIES, isOverdue } from "./constants.js";

export default function App() {
  const { books, loans, loading, error, addBook, updateBook, deleteBook, issueBook, returnLoan } = useLibrary();

  const [tab, setTab] = useState("books");
  const [editing, setEditing] = useState(null);
  const [issuing, setIssuing] = useState(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState({ key: "title", dir: "asc" });
  const [loanFilter, setLoanFilter] = useState("active");

  const visibleBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books
      .filter((b) => category === "All" || b.category === category)
      .filter(
        (b) =>
          !q ||
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.isbn.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const r = String(a[sort.key]).localeCompare(String(b[sort.key]), undefined, { numeric: true });
        return sort.dir === "asc" ? r : -r;
      });
  }, [books, query, category, sort]);

  const visibleLoans = useMemo(
    () =>
      loans.filter((l) =>
        loanFilter === "all" ? true : loanFilter === "active" ? !l.returnedAt : !!l.returnedAt
      ),
    [loans, loanFilter]
  );

  const stats = useMemo(() => {
    const active = loans.filter((l) => !l.returnedAt);
    return {
      titles: books.length,
      available: books.reduce((sum, b) => sum + b.availableCopies, 0),
      issued: active.length,
      overdue: active.filter(isOverdue).length,
    };
  }, [books, loans]);

  const toggleSort = (key) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));

  const startEdit = (book) => {
    setIssuing(null);
    setEditing(book);
  };

  const startIssue = (book) => {
    setEditing(null);
    setIssuing(book);
  };

  const submitBook = async (data) => {
    const result = editing ? await updateBook(editing.id, data) : await addBook(data);
    if (result.ok) setEditing(null);
    return result;
  };

  const submitIssue = async (data) => {
    const result = await issueBook(issuing.id, data);
    if (result.ok) setIssuing(null);
    return result;
  };

  const removeBook = async (id) => {
    const result = await deleteBook(id);
    if (result.ok && editing?.id === id) setEditing(null);
    if (result.ok && issuing?.id === id) setIssuing(null);
  };

  // Keep the issue form's copy count fresh after the list reloads
  const issuingBook = issuing ? books.find((b) => b.id === issuing.id) || issuing : null;

  return (
    <div className="app">
      <header className="top">
        <h1>Library management</h1>
        <p className="muted">Manage the book catalogue and track who has borrowed what.</p>
      </header>

      <section className="stats" aria-label="Library summary">
        <div className="stat"><strong>{stats.titles}</strong><span>Titles</span></div>
        <div className="stat"><strong>{stats.available}</strong><span>Copies available</span></div>
        <div className="stat"><strong>{stats.issued}</strong><span>Books issued</span></div>
        <div className={`stat ${stats.overdue ? "alert" : ""}`}><strong>{stats.overdue}</strong><span>Overdue</span></div>
      </section>

      {error && <div className="banner" role="alert">{error}</div>}

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "books"} className={tab === "books" ? "active" : ""} onClick={() => setTab("books")}>
          Books
        </button>
        <button role="tab" aria-selected={tab === "loans"} className={tab === "loans" ? "active" : ""} onClick={() => setTab("loans")}>
          Issued books
        </button>
      </div>

      {loading ? (
        <p className="muted">Loading...</p>
      ) : tab === "books" ? (
        <main className="layout">
          <aside>
            {issuingBook ? (
              <IssueForm book={issuingBook} onSubmit={submitIssue} onCancel={() => setIssuing(null)} />
            ) : (
              <BookForm books={books} editing={editing} onSubmit={submitBook} onCancel={() => setEditing(null)} />
            )}
          </aside>

          <section>
            <div className="toolbar">
              <input
                type="search"
                placeholder="Search by title, author or ISBN"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search books"
              />
              <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
                <option>All</option>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>

            <BookTable
              books={visibleBooks}
              sort={sort}
              onSort={toggleSort}
              onEdit={startEdit}
              onDelete={removeBook}
              onIssue={startIssue}
            />
          </section>
        </main>
      ) : (
        <main>
          <div className="toolbar single">
            <select value={loanFilter} onChange={(e) => setLoanFilter(e.target.value)} aria-label="Filter loans">
              <option value="active">Currently issued</option>
              <option value="returned">Returned</option>
              <option value="all">All loans</option>
            </select>
          </div>
          <LoanTable loans={visibleLoans} onReturn={returnLoan} />
        </main>
      )}
    </div>
  );
}

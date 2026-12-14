export default function BookTable({ books, sort, onSort, onEdit, onDelete, onIssue }) {
  const header = (key, label) => (
    <th aria-sort={sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button className="sort" onClick={() => onSort(key)}>
        {label}
        {sort.key === key && <span aria-hidden="true">{sort.dir === "asc" ? " ▲" : " ▼"}</span>}
      </button>
    </th>
  );

  if (books.length === 0) {
    return (
      <div className="panel empty">
        <p>No books to show. Clear the filters or add a new book.</p>
      </div>
    );
  }

  return (
    <div className="panel table-wrap">
      <table>
        <thead>
          <tr>
            {header("title", "Title")}
            {header("category", "Category")}
            <th>ISBN</th>
            {header("availableCopies", "Available")}
            <th><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {books.map((b) => (
            <tr key={b.id}>
              <td>
                <div className="title">{b.title}</div>
                <div className="muted">{b.author}</div>
              </td>
              <td>{b.category}</td>
              <td className="mono">{b.isbn}</td>
              <td>
                {b.availableCopies > 0 ? (
                  <span className="badge ok">{b.availableCopies} of {b.totalCopies}</span>
                ) : (
                  <span className="badge out">All {b.totalCopies} issued</span>
                )}
              </td>
              <td className="row-actions">
                <button className="btn small primary" disabled={b.availableCopies === 0} onClick={() => onIssue(b)}>
                  Issue
                </button>
                <button className="btn small" onClick={() => onEdit(b)}>Edit</button>
                <button
                  className="btn small danger"
                  onClick={() => window.confirm(`Delete "${b.title}"?`) && onDelete(b.id)}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

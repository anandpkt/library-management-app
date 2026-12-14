export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5001/api";

export const CATEGORIES = [
  "Fiction",
  "Non-Fiction",
  "Science",
  "Technology",
  "History",
  "Biography",
  "Children",
];

export const EMPTY_BOOK = {
  title: "",
  author: "",
  isbn: "",
  category: CATEGORIES[0],
  totalCopies: "1",
};

export const EMPTY_ISSUE = {
  borrowerName: "",
  borrowerId: "",
  days: "14",
};

export const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

export const isOverdue = (loan) => !loan.returnedAt && new Date(loan.dueDate) < new Date();

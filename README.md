# Library Management (React + Express + MongoDB)

## Folder structure

```
library-management-app/
├── package.json        (runs both apps with one command)
├── backend/            Express API, port 5001
│   ├── server.js
│   ├── .env
│   └── package.json
└── frontend/           React + Vite app, port 5174
    ├── index.html
    ├── vite.config.js
    └── src/
```

## Run

1. Start MongoDB (or put your Atlas connection string in `backend/.env` as `MONGO_URI`).
2. In this folder:

```
npm install
npm run dev
```

`npm install` installs the root, backend and frontend packages.
`npm run dev` starts the API at http://localhost:5001 and the app at http://localhost:5174.

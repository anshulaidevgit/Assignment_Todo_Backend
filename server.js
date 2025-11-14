const express = require('express');
const session = require('express-session');
const fs = require('fs');
const path = require('path');
const uuid = require('uuid');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(session({
    secret: 'your_secret_key', // Replace with a strong secret key
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false } // Set to true in production with HTTPS
}));

const USERS_FILE = path.join(__dirname, 'users.json');
const TODOS_FILE = path.join(__dirname, 'todos.json');

// Helper functions to load/save data
const loadData = (filePath) => {
    try {
        const data = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        if (error.code === 'ENOENT') {
            return {}; // File not found, return empty object
        }
        console.error(`Error reading ${filePath}:`, error);
        return {};
    }
};

const saveData = (filePath, data) => {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 4), 'utf8');
};

// Middleware to check if user is authenticated
const authenticateUser = (req, res, next) => {
    if (!req.session.userId) {
        return res.status(403).json({ message: 'Unauthorized, please log in' });
    }
    next();
};

// Signup route
app.post('/signup', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ message: 'Username and password are required' });
    }

    const users = loadData(USERS_FILE);
    if (users[username]) {
        return res.status(409).json({ message: 'Username already exists' });
    }

    const userId = uuid.v4();
    users[username] = { id: userId, password };
    saveData(USERS_FILE, users);

    res.status(201).json({ message: 'User created successfully', userId });
});

// Login route
app.post('/login', (req, res) => {
    const { username, password } = req.body;

    const users = loadData(USERS_FILE);
    const user = users[username];

    if (!user || user.password !== password) {
        return res.status(401).json({ message: 'Invalid credentials' });
    }

    req.session.userId = user.id;
    res.status(200).json({ message: 'Logged in successfully', userId: user.id });
});

// Logout route
app.post('/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) {
            return res.status(500).json({ message: 'Could not log out, please try again' });
        }
        res.status(200).json({ message: 'Logged out successfully' });
    });
});

// Get user's todos
app.get('/todos', authenticateUser, (req, res) => {
    const todos = loadData(TODOS_FILE);
    const userTodos = Object.values(todos).filter(todo => todo.userId === req.session.userId);
    res.status(200).json(userTodos);
});

// Create a new todo
app.post('/todos', authenticateUser, (req, res) => {
    const { title, status } = req.body;

    if (!title) {
        return res.status(400).json({ message: 'Todo title is required' });
    }

    const todos = loadData(TODOS_FILE);
    const todoId = uuid.v4();
    const newTodo = { id: todoId, userId: req.session.userId, title, status: status || 'pending' };
    todos[todoId] = newTodo;
    saveData(TODOS_FILE, todos);

    res.status(201).json({ message: 'Todo created successfully', todo: newTodo });
});

// Update a todo
app.put('/todos/:id', authenticateUser, (req, res) => {
    const { id } = req.params;
    const { title, status } = req.body;

    const todos = loadData(TODOS_FILE);
    let todo = todos[id];

    if (!todo || todo.userId !== req.session.userId) {
        return res.status(404).json({ message: 'Todo not found or unauthorized' });
    }

    if (title) todo.title = title;
    if (status) todo.status = status;

    saveData(TODOS_FILE, todos);
    res.status(200).json({ message: 'Todo updated successfully', todo });
});

// Delete a todo
app.delete('/todos/:id', authenticateUser, (req, res) => {
    const { id } = req.params;

    const todos = loadData(TODOS_FILE);
    const todo = todos[id];

    if (!todo || todo.userId !== req.session.userId) {
        return res.status(404).json({ message: 'Todo not found or unauthorized' });
    }

    delete todos[id];
    saveData(TODOS_FILE, todos);
    res.status(200).json({ message: 'Todo deleted successfully' });
});

app.get('/', (req, res) => {
    res.send('Welcome to the Node.js Todo App!');
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

# 🚀 Prompt2Web – Autonomous AI Web Agent

**Prompt2Web** is an AI-powered autonomous web development agent that transforms natural language prompts into functional websites.

Instead of manually writing HTML, CSS, and JavaScript, users simply describe what they want to build. The AI agent understands the requirements, plans the necessary actions, executes development tools, creates project files, and generates a working website.

## ✨ Key Features

- **Natural Language to Website:** Generate websites using simple text prompts.
- **Autonomous AI Agent:** AI decides which tools to execute based on the user's requirements.
- **Tool Calling:** Uses function/tool calling to interact with the development environment.
- **Automated File Creation:** Creates and updates HTML, CSS, and JavaScript files.
- **Multi-Step Execution:** Executes multiple development operations to complete a task.
- **Live Website Preview:** Preview the generated website in the browser.
- **Project Workspace:** Maintains generated files inside a dedicated workspace directory.

## 🧠 How It Works

Prompt2Web follows an AI Agent execution workflow:

1. **User Prompt:** User describes the website they want to create.
2. **AI Processing:** The LLM analyzes the prompt and determines the required actions.
3. **Tool Selection:** The AI selects appropriate tools such as `writeFile`.
4. **Tool Execution:** The Node.js backend executes the selected tool.
5. **File Generation:** Website files are created or updated inside the workspace.
6. **Iteration:** The agent can perform additional tool calls based on the task requirements.
7. **Preview:** The generated website can be viewed in the browser.

## 🏗️ Architecture

```text
             USER
               |
               v
       Frontend Interface
               |
               v
         Node.js Server
               |
               v
          LLM / AI Model
               |
               v
        Tool Calling Engine
               |
        +------+------+
        |             |
        v             v
     writeFile    Other Tools
        |             |
        +------+------+
               |
               v
        Project Workspace
               |
               v
        Generated Website
               |
               v
          Live Preview
```

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | Backend runtime |
| Express.js | Backend web framework |
| JavaScript | Application logic |
| HTML5 | Frontend structure |
| CSS3 | Frontend styling |
| LLM API | AI-powered reasoning and generation |
| Function Calling | Tool selection and execution |
| Git & GitHub | Version control |

## 📂 Project Structure

```text
AI-Agent/
│
├── public/
│   ├── index.html
│   ├── style.css
│   └── app.js
│
├── workspace/
│   └── Generated website files
│
├── server.js
├── package.json
├── package-lock.json
├── .gitignore
└── README.md
```

## ⚙️ Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/anuragtiwari-stacks/Prompt2Web.git
```

### 2. Navigate to the Project

```bash
cd Prompt2Web
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the root directory and configure the API credentials required by your selected LLM provider.

```env
GEMINI_API_KEY=your_api_key_here
```

### 5. Start the Application

```bash
npm start
```

Open your browser and navigate to:

```text
http://localhost:3000
```

## 💡 Example Prompts

Try giving the agent prompts such as:

- Build a modern portfolio website for a software developer.
- Create a responsive landing page for an online shopping platform.
- Build a restaurant website with a menu and contact section.
- Create a movie recommendation website with a modern UI.

## 🎯 Project Objective

The objective of Prompt2Web is to explore how autonomous AI agents can simplify software development by combining LLM reasoning, function calling, backend execution, and automated file generation.

It demonstrates the practical implementation of an AI agent that does more than generate text — it interacts with tools and performs development tasks.

## 🔮 Future Enhancements

- [ ] Multi-agent architecture for specialized development tasks.
- [ ] React and modern frontend framework support.
- [ ] Backend API and database generation.
- [ ] Authentication and authorization implementation.
- [ ] Automated debugging and error fixing.
- [ ] Code validation and testing.
- [ ] Git integration and automatic deployment.
- [ ] Persistent project memory and conversation history.

## 👨‍💻 Author

**Anurag Tiwari**

- GitHub: [@anuragtiwari-stacks](https://github.com/anuragtiwari-stacks)
- Project: [Prompt2Web](https://github.com/anuragtiwari-stacks/Prompt2Web)

---

⭐ If you find this project interesting, consider giving it a star!

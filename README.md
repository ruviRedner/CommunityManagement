# Community Management

A mobile-first full-stack application for managing community finances, members, charges, payments, expenses, and activity history.

The system gives community managers a clear overview of the community fund and provides simple tools for handling daily financial activity.

## Features

- Community dashboard with:
  - Current balance
  - Open debts
  - Paid income
  - Total expenses
  - Community member count
- Community member management
- Guest management
- Creation of charges for members and guests
- Marking charges as paid
- Displaying each member's real open debt
- Expense creation and deletion
- Financial activity history
- Mobile-first interface
- Shared TypeScript types between the frontend and backend

## Tech Stack

### Frontend

- React
- TypeScript
- Vite
- Ant Design
- TanStack Query
- React Router
- SCSS Modules
- Axios

### Backend

- Node.js
- NestJS
- MongoDB
- Mongoose
- Swagger / OpenAPI
- Class Validator

### Development Tools

- Nx Monorepo
- ESLint
- Git

## Project Structure

```text
community-management/
├── apps/
│   ├── client/          # React frontend
│   ├── server/          # NestJS backend
│   ├── client-e2e/      # Frontend end-to-end tests
│   └── server-e2e/      # Backend end-to-end tests
├── libs/
│   └── shared-types/    # Shared TypeScript types
├── nx.json
├── package.json
└── README.md
```

## Main Business Flow

1. Add a community member or guest.
2. Create a financial charge for that payer.
3. View the open debt in the charges and members screens.
4. Mark the charge as paid.
5. Add or delete community expenses.
6. View the updated financial summary on the dashboard.
7. Review recorded actions in the history screen.

## Requirements

Before running the project, make sure the following are installed:

- Node.js
- npm
- MongoDB
- Git

## Installation

Clone the repository:

```bash
git clone https://github.com/ruviRedner/CommunityManagement.git
```

Enter the project directory:

```bash
cd CommunityManagement
```

Install dependencies:

```bash
npm install
```

## Environment Configuration

Create the required environment files from the provided example files:

```text
apps/server/.env.example
apps/client/.env.example
```

Copy each example file to a new `.env` file and provide the appropriate local values.

Environment files containing private values must not be committed to Git.

## Running the Application

Open two terminals from the project root.

### Start the backend

```bash
npx nx serve server
```

### Start the frontend

```bash
npx nx serve client
```

Open the frontend URL printed in the terminal.

## Code Quality

Run lint for all projects:

```bash
npx nx run-many -t lint
```

Build all projects:

```bash
npx nx run-many -t build
```

Both commands should complete successfully before submitting or deploying the project.

## Core Financial Calculations

The dashboard uses the following calculations:

```text
Balance = Paid income - Expenses
Open debts = Sum of all unpaid charges
Paid income = Sum of all paid charges
Expenses = Sum of all existing expenses
Members count = Community members only
```

Guests are stored separately and are not included in the community member count.

## API Documentation

The backend uses Swagger/OpenAPI to document the available API endpoints.

Start the backend and open the Swagger route configured in the NestJS application.

## Current Status

The MVP includes the main community-management flows:

- Members
- Guests
- Charges
- Payments
- Expenses
- Dashboard summary
- Activity history

## Author

**Reuven Yosef Redner**

- GitHub: [ruviRedner](https://github.com/ruviRedner)
- LinkedIn: [ruvi-redner-685008326](https://www.linkedin.com/in/ruvi-redner-685008326/)

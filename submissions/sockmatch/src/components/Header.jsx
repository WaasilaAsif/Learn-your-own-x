import YourSock from "./YourSock";

export default function Header({ app, userSock }) {
  return (
    <header className="header">
      <div className="logo">🧦</div>
      <div className="header-text">
        <h1>{app.name}</h1>
        <p>{app.tagline}</p>
      </div>
      <YourSock sock={userSock} />
    </header>
  );
}
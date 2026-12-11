
import './App.css'


function App() {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-600 text-2xl">
            🎟️
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">
              Eventora
            </h1>
            <p className="text-sm text-slate-400">
              Event Ticket Booking
            </p>
          </div>
        </div>

        <h2 className="mb-2 text-2xl font-bold text-white">
          Welcome Back!
        </h2>

        <p className="mb-6 text-slate-400">
          Discover and book your favourite events.
        </p>

        <button className="w-full rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white transition hover:bg-violet-700 active:scale-95">
          Explore Events
        </button>

        <p className="mt-5 text-center text-xs text-slate-500">
          Built with React + Tailwind CSS
        </p>
      </div>
    </div>
  );
}

export default App;



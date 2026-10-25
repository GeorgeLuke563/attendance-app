"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="card max-w-md text-center">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="mt-2 text-sm text-gray-600">
          Please try again. If this keeps happening on a new install, open{" "}
          <a href="/api/health" className="text-brand-600 underline">/api/health</a> to check the database connection.
        </p>
        <button onClick={reset} className="btn mt-5">Try again</button>
      </div>
    </main>
  );
}

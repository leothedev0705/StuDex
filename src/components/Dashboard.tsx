import { useState } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';
import Overview from './Overview';

export default function Dashboard() {
  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto bg-white p-8">
          <Overview />
        </main>
      </div>
    </div>
  );
}

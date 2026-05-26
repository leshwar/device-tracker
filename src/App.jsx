import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import DeviceGrid from './components/DeviceGrid';
import AddDeviceModal from './components/AddDeviceModal';
import DeviceDetailModal from './components/DeviceDetailModal';
import AIChatPanel from './components/AIChatPanel';
import { useDevices } from './hooks/useDevices';
import { useDarkMode } from './hooks/useDarkMode';

export default function App() {
  const [category, setCategory] = useState('all');
  const [owner, setOwner] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [dark, setDark] = useDarkMode();
  const [sidebarWidth, setSidebarWidth] = useState(400);
  const isResizing = useRef(false);

  const handleMouseDown = useCallback((e) => {
    e.preventDefault();
    isResizing.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }, []);

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isResizing.current) return;
      const newWidth = window.innerWidth - e.clientX;
      setSidebarWidth(Math.max(320, Math.min(700, newWidth)));
    };
    const handleMouseUp = () => {
      if (isResizing.current) {
        isResizing.current = false;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const {
    devices,
    stats,
    loading,
    refresh,
    addDevice,
    updateDevice,
    deleteDevice,
  } = useDevices(category);

  const filteredDevices = useMemo(() => {
    if (!owner) return devices;
    return devices.filter(d => d.owner === owner);
  }, [devices, owner]);

  const handleAddDevice = async (data) => {
    await addDevice(data);
    setShowAddModal(false);
  };

  const handleUpdateDevice = async (id, data) => {
    await updateDevice(id, data);
    setSelectedDevice(null);
  };

  const handleDeleteDevice = async (id) => {
    await deleteDevice(id);
    setSelectedDevice(null);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--color-surface)] dark:bg-[#0f1117]">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden modal-backdrop animate-fade-in"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <Sidebar
        category={category}
        onCategoryChange={(c) => {
          setCategory(c);
          setSidebarOpen(false);
        }}
        stats={stats}
        isOpen={sidebarOpen}
        owner={owner}
        onOwnerChange={setOwner}
      />

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header
          onAddDevice={() => setShowAddModal(true)}
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          dark={dark}
          onToggleDark={() => setDark(!dark)}
          onOpenChat={() => setChatOpen(true)}
        />

        <div className="flex-1 flex min-h-0">
          <main className={`flex-1 overflow-y-auto p-3 md:p-4 lg:p-6 @container/main ${selectedDevice ? 'hidden md:block' : ''}`}>
            <Dashboard stats={stats} devices={filteredDevices} onSelectDevice={setSelectedDevice} />
            <DeviceGrid
              devices={filteredDevices}
              loading={loading}
              onSelectDevice={setSelectedDevice}
              category={category}
            />
          </main>

          {/* Detail sidebar panel */}
          {selectedDevice && (
            <aside
              className="w-full md:shrink-0 overflow-y-auto relative"
              style={{ width: typeof window !== 'undefined' && window.innerWidth >= 768 ? sidebarWidth : undefined }}
            >
              {/* Resize handle */}
              <div
                onMouseDown={handleMouseDown}
                className="hidden md:block absolute left-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-primary-400/40 active:bg-primary-500/50 z-20 transition-colors"
              />
              <DeviceDetailModal
                key={selectedDevice.id}
                device={selectedDevice}
                onClose={() => setSelectedDevice(null)}
                onUpdate={handleUpdateDevice}
                onDelete={handleDeleteDevice}
                onRefresh={refresh}
              />
            </aside>
          )}
        </div>
      </div>

      {/* Modals */}
      {showAddModal && (
        <AddDeviceModal
          onClose={() => setShowAddModal(false)}
          onSubmit={handleAddDevice}
          defaultCategory={category !== 'all' ? category : undefined}
        />
      )}

      {chatOpen && (
        <AIChatPanel
          category={category}
          isOpen={chatOpen}
          onClose={() => setChatOpen(false)}
        />
      )}
    </div>
  );
}

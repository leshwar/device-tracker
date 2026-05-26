import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';

export function useDevices(category) {
  const [devices, setDevices] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDevices = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [devicesData, statsData] = await Promise.all([
        api.getDevices(category),
        api.getStats(category),
      ]);
      setDevices(devicesData);
      setStats(statsData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  const addDevice = async (data) => {
    const device = await api.createDevice(data);
    await fetchDevices();
    return device;
  };

  const updateDevice = async (id, data) => {
    const device = await api.updateDevice(id, data);
    await fetchDevices();
    return device;
  };

  const deleteDevice = async (id) => {
    await api.deleteDevice(id);
    await fetchDevices();
  };

  return {
    devices,
    stats,
    loading,
    error,
    refresh: fetchDevices,
    addDevice,
    updateDevice,
    deleteDevice,
  };
}

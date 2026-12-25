import React, { createContext, useState, useContext, useEffect } from 'react';
import { saveToLocalStorage, getFromLocalStorage } from '../utils/storage.js';

const CartContext = createContext();

const defaultCart = {
  customPackageId: null,
  tripTemplate: null,
  tripPreferences: null,
  destinations: [],
  numberOfTravelers: 1,
  startDate: '',
  endDate: '',
  totalDays: 0,
  totalPrice: 0,
  accommodationTotal: 0,
  transportTotal: 0,
  activitiesTotal: 0,
  budgetType: 'standard', // 'economy' | 'standard' | 'luxury'
  estimatedBudget: 0,
  budgetRange: { min: 0, max: 0 },
  specialRequests: '',
};

const rateFields = {
  economy: ['economyPerNight', 'minPrice'],
  standard: ['standardPerNight', 'avgPrice'],
  luxury: ['luxuryPerNight', 'maxPrice'],
};

// Matches the server: every charge is per traveler. The server works out the saved price itself.
// If any stop has no price on file, there is no estimate and the team prices the trip.
const calculateTotals = (destinations, travelers, budgetType) => {
  const totalDays = destinations.reduce((sum, dest) => sum + (dest.nights ?? dest.days ?? 0), 0);
  const totals = { accommodationTotal: 0, transportTotal: 0, activitiesTotal: 0 };
  const [main, legacy] = rateFields[budgetType] || rateFields.standard;
  for (const dest of destinations) {
    const perNight = dest[main] ?? dest[legacy];
    if (!Number.isFinite(perNight)) {
      return { totalDays, totalPrice: 0, accommodationTotal: 0, transportTotal: 0, activitiesTotal: 0 };
    }
    totals.accommodationTotal += perNight * (dest.nights ?? dest.days ?? 0) * travelers;
    totals.transportTotal += (dest.transportCharge ?? 0) * travelers;
    totals.activitiesTotal += (dest.activitiesCharge ?? 0) * travelers;
  }
  return { totalDays, ...totals, totalPrice: totals.accommodationTotal + totals.transportTotal + totals.activitiesTotal };
};

// Recalculates saved carts, because older ones hold totals from the previous formula.
const restoreCart = (saved) => {
  if (!saved || !Array.isArray(saved.destinations)) return defaultCart;
  const cart = { ...defaultCart, ...saved };
  return { ...cart, ...calculateTotals(cart.destinations, cart.numberOfTravelers, cart.budgetType) };
};

export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState(() => restoreCart(getFromLocalStorage('cart')));

  const updateCart = (updates) => {
    setCart((prev) => {
      const updated = { ...prev, ...updates };
      const totals = calculateTotals(
        updated.destinations,
        updated.numberOfTravelers,
        updated.budgetType
      );
      return { ...updated, ...totals };
    });
  };

  const addDestination = (destination) => {
    setCart((prev) => {
      const destinations = [...prev.destinations, destination];
      return { ...prev, destinations, ...calculateTotals(destinations, prev.numberOfTravelers, prev.budgetType) };
    });
  };

  const removeDestination = (index) => {
    updateCart({ destinations: cart.destinations.filter((_, i) => i !== index) });
  };

  const updateDestination = (index, updatedDestination) => {
    const updatedDestinations = cart.destinations.map((dest, i) =>
      i === index ? updatedDestination : dest
    );
    updateCart({ destinations: updatedDestinations });
  };

  const setTravelers = (number) => {
    updateCart({ numberOfTravelers: number });
  };

  const setBudgetType = (type) => {
    updateCart({ budgetType: type });
  };

  const clearCart = () => {
    setCart(defaultCart);
  };

  useEffect(() => {
    saveToLocalStorage('cart', cart);
  }, [cart]);

  return (
    <CartContext.Provider
      value={{
        cart,
        addDestination,
        removeDestination,
        updateDestination,
        setTravelers,
        setBudgetType,
        updateCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
};

export default CartContext;

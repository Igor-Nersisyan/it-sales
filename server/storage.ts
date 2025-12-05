import { type User, type InsertUser, type Manager, type InsertManager, type TrainingSession } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Manager methods
  getManagers(): Promise<Manager[]>;
  getManager(id: string): Promise<Manager | undefined>;
  getManagerByName(name: string): Promise<Manager | undefined>;
  createManager(manager: InsertManager): Promise<Manager>;
  
  // Training session methods
  getTrainingSessions(): Promise<TrainingSession[]>;
  getTrainingSessionsByManager(managerId: string): Promise<TrainingSession[]>;
  createTrainingSession(session: Omit<TrainingSession, "id" | "createdAt">): Promise<TrainingSession>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private managers: Map<string, Manager>;
  private trainingSessions: Map<string, TrainingSession>;

  constructor() {
    this.users = new Map();
    this.managers = new Map();
    this.trainingSessions = new Map();
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  // Manager methods
  async getManagers(): Promise<Manager[]> {
    return Array.from(this.managers.values()).sort((a, b) => 
      a.name.localeCompare(b.name)
    );
  }

  async getManager(id: string): Promise<Manager | undefined> {
    return this.managers.get(id);
  }

  async getManagerByName(name: string): Promise<Manager | undefined> {
    return Array.from(this.managers.values()).find(
      (manager) => manager.name.toLowerCase() === name.toLowerCase()
    );
  }

  async createManager(insertManager: InsertManager): Promise<Manager> {
    const id = randomUUID();
    const manager: Manager = { 
      ...insertManager, 
      id,
      createdAt: new Date().toISOString()
    };
    this.managers.set(id, manager);
    return manager;
  }

  // Training session methods
  async getTrainingSessions(): Promise<TrainingSession[]> {
    return Array.from(this.trainingSessions.values()).sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async getTrainingSessionsByManager(managerId: string): Promise<TrainingSession[]> {
    return Array.from(this.trainingSessions.values())
      .filter(session => session.managerId === managerId)
      .sort((a, b) => 
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }

  async createTrainingSession(sessionData: Omit<TrainingSession, "id" | "createdAt">): Promise<TrainingSession> {
    const id = randomUUID();
    const session: TrainingSession = { 
      ...sessionData, 
      id,
      createdAt: new Date().toISOString()
    };
    this.trainingSessions.set(id, session);
    return session;
  }
}

export const storage = new MemStorage();

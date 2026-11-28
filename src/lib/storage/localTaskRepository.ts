import { Task } from '../../types/task';
import { TaskRepository } from './taskRepository';
import { safeStorage } from './safeStorage';

const STORAGE_KEY = 'campus_compass_tasks_v1';

export class LocalStorageTaskRepository implements TaskRepository {
  private key: string;

  constructor(key = STORAGE_KEY) {
    this.key = key;
  }

  private readFromStorage(): Task[] {
    try {
      const raw = safeStorage.getItem(this.key);
      if (!raw) {
        return [];
      }
      return JSON.parse(raw) as Task[];
    } catch (err) {
      console.error('Failed to parse tasks from localStorage:', err);
      return [];
    }
  }

  private writeToStorage(tasks: Task[]): void {
    try {
      safeStorage.setItem(this.key, JSON.stringify(tasks));
    } catch (err) {
      console.error('Failed to write tasks to localStorage:', err);
    }
  }

  async getTasks(): Promise<Task[]> {
    return Promise.resolve(this.readFromStorage());
  }

  async getTask(id: string): Promise<Task | null> {
    const tasks = this.readFromStorage();
    const found = tasks.find((t) => t.id === id);
    return Promise.resolve(found ?? null);
  }

  async saveTask(task: Task): Promise<Task> {
    const tasks = this.readFromStorage();
    const existingIndex = tasks.findIndex((t) => t.id === task.id);
    let updated: Task[];

    if (existingIndex >= 0) {
      updated = [...tasks];
      updated[existingIndex] = task;
    } else {
      updated = [task, ...tasks];
    }

    this.writeToStorage(updated);
    return Promise.resolve(task);
  }

  async updateTask(task: Task): Promise<Task> {
    const tasks = this.readFromStorage();
    const index = tasks.findIndex((t) => t.id === task.id);
    if (index === -1) {
      throw new Error(`Task with ID ${task.id} not found.`);
    }

    const updated = [...tasks];
    updated[index] = task;
    this.writeToStorage(updated);
    return Promise.resolve(task);
  }

  async deleteTask(id: string): Promise<void> {
    const tasks = this.readFromStorage();
    const filtered = tasks.filter((t) => t.id !== id);
    this.writeToStorage(filtered);
    return Promise.resolve();
  }
}

export const taskRepository = new LocalStorageTaskRepository();

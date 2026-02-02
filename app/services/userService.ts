import { mongoDBService, User } from '../config/mongodb';
import { auth } from '../config/firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';

export class UserService {
  
  /**
   * Initialize user service and sync Firebase auth with MongoDB
   */
  static async initialize(): Promise<void> {
    try {
      await mongoDBService.connect();
      
      // Listen for Firebase auth state changes
      onAuthStateChanged(auth, async (firebaseUser) => {
        if (firebaseUser) {
          await this.syncUserToMongoDB(firebaseUser);
        }
      });
      
      console.log('User service initialized');
    } catch (error) {
      console.error('Failed to initialize user service:', error);
    }
  }

  /**
   * Sync Firebase user to MongoDB
   */
  static async syncUserToMongoDB(firebaseUser: FirebaseUser): Promise<void> {
    try {
      const userData: Omit<User, '_id'> = {
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        displayName: firebaseUser.displayName || undefined,
        photoURL: firebaseUser.photoURL || undefined,
        createdAt: new Date().toISOString()
      };

      await mongoDBService.saveUser(userData);
      console.log('User synced to MongoDB:', firebaseUser.uid);
    } catch (error) {
      console.error('Failed to sync user to MongoDB:', error);
    }
  }

  /**
   * Get current user from MongoDB
   */
  static async getCurrentUser(): Promise<User | null> {
    try {
      const firebaseUser = auth.currentUser;
      if (!firebaseUser) return null;

      return await mongoDBService.getUserByUid(firebaseUser.uid);
    } catch (error) {
      console.error('Failed to get current user:', error);
      return null;
    }
  }

  /**
   * Update user profile in MongoDB
   */
  static async updateUserProfile(updates: Partial<Pick<User, 'displayName' | 'photoURL'>>): Promise<boolean> {
    try {
      const firebaseUser = auth.currentUser;
      if (!firebaseUser) return false;

      const collection = await mongoDBService.getUsersCollection();
      const result = await collection.updateOne(
        { uid: firebaseUser.uid },
        { 
          $set: {
            ...updates,
            lastLoginAt: new Date().toISOString()
          }
        }
      );

      return result.modifiedCount > 0;
    } catch (error) {
      console.error('Failed to update user profile:', error);
      return false;
    }
  }
}

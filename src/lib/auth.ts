import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";
import { getDatabase, getMongoClient, withConnectionGate } from "@/lib/mongodb";

// One shared MongoClient per runtime (see @/lib/mongodb): never closed, reused
// across requests, and reconnected instead of reused if it was ever closed.
// The adapter factory's result is gated so every Better Auth database
// operation awaits a healthy connection first — a failed connect can no
// longer poison later requests with MongoTopologyClosedError.
// getDatabase() binds the shared "Bechedaw" database (MONGODB_DB_NAME), the
// same one the Express server uses, so accounts are never split across DBs.
const mongoAdapterFactory = mongodbAdapter(getDatabase(), { client: getMongoClient() });

export const auth = betterAuth({
    database: (options: Parameters<typeof mongoAdapterFactory>[0]) =>
        withConnectionGate(mongoAdapterFactory(options)),
    user: {
        additionalFields: {
            // Canonical Bechedaw roles. Legacy accounts in the DB still carry
            // "customer"/"vendor " — readers normalize via normalizeRole()
            // (src/components/shared/navbar/nav-links.ts). Admin is never
            // selectable at sign-up; it is granted server-side only.
            role: {
                type: ["user", "seller", "admin"],
                required: true,
                // Roles are granted by the server-side seller/admin workflows.
                // Never accept `role` from a public sign-up request.
                input: false,
                defaultValue: "user",
            },
        },
    },
    emailAndPassword: { 
        enabled: true, 
    }, 
    socialProviders: { 
        google: { 
            clientId: process.env.GOOGLE_CLIENT_ID as string, 
            clientSecret: process.env.GOOGLE_CLIENT_SECRET as string, 
            mapProfileToUser: () => ({ role: "user" }),
        }, 
    }, 
    plugins: [
        jwt(), 
    ],
    session:{
        cookieCache:{
            enabled: true,
            strategy: 'jwt',
            maxAge: 7 * 24 * 60 * 60,
        }
    }
});

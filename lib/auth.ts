import bcrypt from "bcrypt";
import { db } from "@/lib/db";

export async function verifyUser(email: string, password: string) {
    const result = await db.query(
        `
        SELECT *
        FROM panel_users
        WHERE email = $1
        LIMIT 1
        `,
        [email]
    );

    console.log("EMAIL RECEBIDO:", email);
    console.log("PASSWORD RECEBIDA:", password);
    console.log("USUÁRIOS ENCONTRADOS:", result.rows.length);

    if (result.rows.length === 0) {
        console.log("Nenhum usuário encontrado com esse email.");
        return null;
    }

    const user = result.rows[0];

    console.log("USER DO BANCO:", {
        id: user.id,
        email: user.email,
        password_hash: user.password_hash,
        role: user.role,
        is_active: user.is_active,
    });

    const valid = await bcrypt.compare(password, user.password_hash);

    console.log("RESULTADO DO BCRYPT.COMPARE:", valid);

    if (!valid) return null;

    return user;
}
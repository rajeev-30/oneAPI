import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken';
import User from "./user.model";
import { signupSchema, loginSchema } from "./user.validation";
import { AppError } from '../../types/errors';
import { getRedisClient } from '@config/redis';

const getUserCacheKey = (userId: string): string => `user:${userId}`;
export const AUTH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;

const cacheUser = async (userId: string, user: any): Promise<void> => {
    const userData = typeof user.toObject === "function" ? user.toObject() : { ...user };
    delete userData.password;
    await getRedisClient().set(
        getUserCacheKey(userId),
        JSON.stringify(userData),
        "EX",
        AUTH_TOKEN_TTL_SECONDS,
    );
}

const comparePassword = async (password: string, userPassword: string): Promise<boolean> => {
    return await bcrypt.compare(password, userPassword);
}

export const generateAuthToken = (userId: string): string => {
    return jwt.sign({ userId }, process.env.JWT_SECRET as string, { expiresIn: AUTH_TOKEN_TTL_SECONDS });
}

const hashPassword = async (password: string): Promise<string> => {
    const salt = await bcrypt.genSalt(10);
    return await bcrypt.hash(password, salt);
}

export const signupService = async (body: unknown) => {
    const result = signupSchema.safeParse(body);
    if(!result.success){
        throw new AppError(result.error.issues[0].message, 400, "VALIDATION_ERROR", result.error.issues);
    }

    const { name, email, password } = result.data;
    const existingUser = await User.findOne({ email });
    if (existingUser) {
        throw new AppError("User already exists", 400, "ALREADY_EXISTS", existingUser);
    }

    const hashedPass = await hashPassword(password);
    const newUser = new User({ name, email, password: hashedPass });
    await newUser.save();

    await cacheUser(newUser._id.toString(), newUser);
    return newUser;
}

export const loginService = async (body: unknown) => {
    const result = loginSchema.safeParse(body);
    if(!result.success){
        throw new AppError(result.error.issues[0].message, 400, "VALIDATION_ERROR", result.error.issues);
    }

    const { email, password } = result.data;
    const user = await User.findOne({ email });
    if (!user || !await comparePassword(password, user.password)) {
        throw new AppError("Invalid email or password", 401, "UNAUTHORIZED", "Please provide valid credentials");
    }

    await cacheUser(user._id.toString(), user);
    return user;
}

export const getUserService = async (userId: string) => {
    const redis = getRedisClient();
    const cacheKey = getUserCacheKey(userId);
    
    const cached = await redis.get(cacheKey);
    if (cached) {
        const cachedUser = JSON.parse(cached);
        const cachedTtl = await redis.ttl(cacheKey);
        const hadPassword = Boolean(cachedUser.password);
        delete cachedUser.password;
        if ((hadPassword && cachedTtl >= 0) || cachedTtl === -1) {
            await redis.set(
                cacheKey,
                JSON.stringify(cachedUser),
                "EX",
                cachedTtl >= 0 ? Math.max(cachedTtl, 1) : AUTH_TOKEN_TTL_SECONDS,
            );
        }
        return cachedUser;
    }

    const user = await User.findById(userId).select("-password");
    if (!user) {
        throw new AppError("User not found", 404, "NOT_FOUND", "Please provide a valid user ID");
    }

    await cacheUser(userId, user);
    return user;
}

export const logoutService = async (userId: string): Promise<void> => {
    const redis = getRedisClient();
    await redis.del(getUserCacheKey(userId));
}

export const updateUserService = async (userId: string, body: unknown) => {
    const cacheKey = getUserCacheKey(userId);

    const result = signupSchema.partial().safeParse(body);
    if(!result.success){
        throw new AppError(result.error.issues[0].message, 400, "VALIDATION_ERROR", result.error.issues);
    }

    const updateData: any = { ...result.data };
    if (updateData.password) {
        updateData.password = await hashPassword(updateData.password);
    }

    const updatedUser = await User.findByIdAndUpdate(userId, { $set: updateData }, { returnDocument: "after" }).select("-password");
    if (!updatedUser) {
        throw new AppError("User not found", 404, "NOT_FOUND", "Please provide a valid user ID");
    }

    await cacheUser(userId, updatedUser);
    return updatedUser;
}
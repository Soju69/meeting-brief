/** @type {import('next').NextConfig} */
const config = process.env.BUILD_STANDALONE === "1" ? { output: "standalone" } : {};

export default config;

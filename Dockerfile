FROM node:22-alpine
WORKDIR /app

COPY package.json serve-flutter.mjs ./
COPY dist ./dist
COPY flutter-web ./flutter-web

ENV PORT=8080
ENV SIM_ENV=staging
ENV SIM_DIST=/app/dist
ENV FLUTTER_ROOT=/app/flutter-web

EXPOSE 8080
CMD ["node", "serve-flutter.mjs"]

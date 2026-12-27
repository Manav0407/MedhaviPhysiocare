const databaseName = process.env.MONGO_INITDB_DATABASE;
const appDatabase = db.getSiblingDB(databaseName);

appDatabase.createUser({
  user: process.env.MONGO_APP_USERNAME,
  pwd: process.env.MONGO_APP_PASSWORD,
  roles: [{ role: 'readWrite', db: databaseName }],
});

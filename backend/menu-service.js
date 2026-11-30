const dynamodb = require("./dynamodb.js");

const {
    ScanCommand,
    GetCommand
} = require("@aws-sdk/lib-dynamodb");

const TABLE_NAME = "cravely-menu";

async function getAllFoods() {
    const foods = [];
    let lastKey;

    do {
        const result = await dynamodb.send(
            new ScanCommand({
                TableName: TABLE_NAME,
                ExclusiveStartKey: lastKey
            })
        );

        foods.push(...(result.Items || []));
        lastKey = result.LastEvaluatedKey;

    } while (lastKey);

    return foods.sort((a, b) => a.id - b.id);
}

async function getFoodById(id) {
    const result = await dynamodb.send(
        new GetCommand({
            TableName: TABLE_NAME,
            Key: {
                id: Number(id)
            },
            ConsistentRead: true
        })
    );

    return result.Item;
}

module.exports = {
    getAllFoods,
    getFoodById
};

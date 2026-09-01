// Azure Functions v3 HTTP-triggered test function
module.exports = async function (context: any, req: any): Promise<any> {
    try {
        context.log('Test HTTP trigger function processed a request.');
        
        return {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                message: 'Test endpoint works', 
                timestamp: new Date().toISOString() 
            })
        };
    } catch (error) {
        context.log.error('Error in test function:', error);
        return {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: 'Internal server error' })
        };
    }
};

from sqlalchemy.engine import make_url

def assert_test_database(database_url:str)->None:
    """
    Prevent integration tests from accessing
    a non-test database.
    """
    
    parsed_url = make_url(database_url)
    
    database_name = parsed_url.database
    
    if database_name != 'ai_documents_test':
        raise RuntimeError(
            "Integration tests must use "
            "the ai_documents_test database. "
            f"Received database: {database_name}"
        )